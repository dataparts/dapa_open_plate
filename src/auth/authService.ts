/**
 * OpenPlate Authentication Service (Phase 4, Task 4.1 & Task 4.4)
 *
 * Implements:
 * - Scrypt-based password hashing with cryptographic salt and timing-safe comparison.
 * - 256-bit entropy session token generation.
 * - Session expiry and active session validation.
 * - Google OAuth2 token verification structure with configurable GOOGLE_CLIENT_ID.
 * - Account creation, login, logout, and settings management.
 */

import crypto from "node:crypto";
import {
    createUser,
    findUserByEmail,
    findUserById,
    findUserByGoogleId,
    updateUser,
    createSession,
    findSessionByToken,
    deleteSessionByToken,
    touchSession,
    getUserSettings,
    saveUserSettings,
    createEmailOtpChallenge,
    findLatestActiveOtpChallenge,
    countRecentOtpChallenges,
    invalidateActiveOtpChallenges,
    incrementOtpAttempts,
    markOtpChallengeVerified,
    consumeOtpChallenge,
    UserRecord,
    SessionRecord,
} from "../db";
import { isEmailProviderConfigured, sendOtpEmail } from "./emailProvider";

const DEFAULT_SESSION_DURATION_DAYS = 7;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export class AuthError extends Error {
    constructor(public code: string, message: string, public status: number = 400) {
        super(message);
        this.name = "AuthError";
    }
}

/**
 * Hash a password using scrypt with a random 16-byte salt.
 */
export function hashPassword(password: string): string {
    const salt = crypto.randomBytes(16).toString("hex");
    const derivedKey = crypto.scryptSync(password, salt, 64);
    return `${salt}:${derivedKey.toString("hex")}`;
}

/**
 * Verify a candidate password against a stored salt:hash string using timingSafeEqual.
 */
export function verifyPassword(password: string, storedHashWithSalt: string): boolean {
    const parts = storedHashWithSalt.split(":");
    if (parts.length !== 2) return false;

    const [salt, expectedHash] = parts;
    const derivedKey = crypto.scryptSync(password, salt, 64);
    const expectedBuffer = Buffer.from(expectedHash, "hex");

    if (derivedKey.length !== expectedBuffer.length) {
        return false;
    }

    return crypto.timingSafeEqual(derivedKey, expectedBuffer);
}

/**
 * Generate a cryptographically secure session token with 256 bits of entropy.
 */
export function generateSessionToken(clientType: "web" | "extension" = "web"): string {
    const prefix = clientType === "extension" ? "op_ext_" : "op_sess_";
    return `${prefix}${crypto.randomBytes(32).toString("hex")}`;
}

/**
 * Calculate session expiry date.
 */
export function calculateExpiry(days = DEFAULT_SESSION_DURATION_DAYS): string {
    const ms = days * 24 * 60 * 60 * 1000;
    return new Date(Date.now() + ms).toISOString();
}

/**
 * Strip sensitive fields from user object before returning to client.
 */
export function sanitizeUser(user: UserRecord) {
    return {
        id: user.id,
        email: user.email,
        name: user.name,
        authProvider: user.authProvider,
        createdAt: user.createdAt,
    };
}

/**
 * Register a new user with email and password.
 */
export async function registerUser(input: {
    email?: string;
    password?: string;
    name?: string;
    clientType?: "web" | "extension";
}): Promise<{ user: ReturnType<typeof sanitizeUser>; session: { token: string; expiresAt: string } }> {
    const email = input.email?.trim().toLowerCase();
    const password = input.password;

    if (!email || !EMAIL_REGEX.test(email)) {
        throw new AuthError("INVALID_EMAIL", "A valid email address is required.", 400);
    }

    if (!password || password.length < 8) {
        throw new AuthError("WEAK_PASSWORD", "Password must be at least 8 characters long.", 400);
    }

    const existing = await findUserByEmail(email);
    if (existing) {
        throw new AuthError("EMAIL_EXISTS", "An account with this email address already exists.", 409);
    }

    const passwordHash = hashPassword(password);
    const user = await createUser({
        email,
        passwordHash,
        name: input.name?.trim() || null,
        authProvider: "local",
    });

    const token = generateSessionToken(input.clientType || "web");
    const expiresAt = calculateExpiry();
    await createSession({
        userId: user.id,
        token,
        clientType: input.clientType || "web",
        expiresAt,
    });

    return {
        user: sanitizeUser(user),
        session: { token, expiresAt },
    };
}

/**
 * Log in a user with email and password.
 */
export async function loginUser(input: {
    email?: string;
    password?: string;
    clientType?: "web" | "extension";
}): Promise<{ user: ReturnType<typeof sanitizeUser>; session: { token: string; expiresAt: string } }> {
    const email = input.email?.trim().toLowerCase();
    const password = input.password;

    if (!email || !password) {
        throw new AuthError("INVALID_CREDENTIALS", "Email and password are required.", 400);
    }

    const user = await findUserByEmail(email);
    if (!user || !user.passwordHash) {
        throw new AuthError("INVALID_CREDENTIALS", "Invalid email or password.", 401);
    }

    const isValid = verifyPassword(password, user.passwordHash);
    if (!isValid) {
        throw new AuthError("INVALID_CREDENTIALS", "Invalid email or password.", 401);
    }

    const token = generateSessionToken(input.clientType || "web");
    const expiresAt = calculateExpiry();
    await createSession({
        userId: user.id,
        token,
        clientType: input.clientType || "web",
        expiresAt,
    });

    return {
        user: sanitizeUser(user),
        session: { token, expiresAt },
    };
}

/**
 * Google Public Keys Cache for Local Cryptographic Signature Verification
 */
interface GoogleJwksKey {
    kty: string;
    alg: string;
    use: string;
    kid: string;
    n: string;
    e: string;
}

let jwksCache: { keys: GoogleJwksKey[]; expiresAt: number } | null = null;

async function getGooglePublicKeys(): Promise<GoogleJwksKey[]> {
    const now = Date.now();
    if (jwksCache && jwksCache.expiresAt > now) {
        return jwksCache.keys;
    }

    try {
        const res = await fetch("https://www.googleapis.com/oauth2/v3/certs");
        if (!res.ok) {
            throw new Error(`Failed to fetch Google certs: HTTP ${res.status}`);
        }
        const data = await res.json() as any;
        const keys = (data.keys || []) as GoogleJwksKey[];
        jwksCache = {
            keys,
            // Cache for 1 hour
            expiresAt: now + 3600 * 1000,
        };
        return keys;
    } catch {
        return jwksCache?.keys || [];
    }
}

/**
 * Verify cryptographic signature of a Google ID token using Google's JWKS public keys.
 */
export async function verifyGoogleTokenSignature(idToken: string): Promise<boolean> {
    const parts = idToken.split(".");
    if (parts.length !== 3) return false;

    try {
        const headerJson = Buffer.from(parts[0], "base64url").toString("utf-8");
        const header = JSON.parse(headerJson);
        if (header.alg !== "RS256" || !header.kid) {
            return false;
        }

        const keys = await getGooglePublicKeys();
        const matchingKey = keys.find((k) => k.kid === header.kid);
        if (!matchingKey) {
            return false;
        }

        const keyObject = crypto.createPublicKey({
            key: matchingKey as any,
            format: "jwk",
        });

        const signedData = Buffer.from(`${parts[0]}.${parts[1]}`);
        const signature = Buffer.from(parts[2], "base64url");

        return crypto.verify("RSA-SHA256", signedData, keyObject, signature);
    } catch {
        return false;
    }
}

/**
 * Decode and verify Google ID Token.
 *
 * Enforces:
 * 1. Cryptographic signature verification against Google rotated keys.
 * 2. Issuer check (must be https://accounts.google.com or accounts.google.com).
 * 3. Audience check (must match configured GOOGLE_CLIENT_ID).
 * 4. Expiry check (token must not be expired).
 * 5. Subject check (must have non-empty sub).
 * 6. Email verification check (must have verified email).
 * 7. Production protection: Simulated/mock tokens are strictly rejected in production.
 */
export async function verifyGoogleIdToken(idToken: string): Promise<{
    googleId: string;
    email: string;
    name?: string;
    emailVerified: boolean;
}> {
    if (!idToken || typeof idToken !== "string") {
        throw new AuthError("INVALID_TOKEN", "Google ID token is required.", 400);
    }

    const isProduction = process.env.NODE_ENV === "production";
    const googleClientId = process.env.GOOGLE_CLIENT_ID;

    // Strict production invariant: NEVER accept simulated/mock tokens in production
    if (isProduction && (idToken.startsWith("mock_google_") || idToken.includes("mock_"))) {
        throw new AuthError("INVALID_TOKEN", "Simulated tokens are strictly prohibited in production.", 401);
    }

    // Isolated unit testing shortcut: ONLY allowed when NODE_ENV is strictly "test" AND not in production
    if (process.env.NODE_ENV === "test" && !isProduction) {
        if (idToken.startsWith("mock_google_")) {
            const raw = idToken.replace("mock_google_", "");
            const parts = raw.split("_");
            const sub = parts[0] || "test-google-sub";
            const email = parts[1] || `${sub}@gmail.com`;
            return {
                googleId: sub,
                email: email.toLowerCase(),
                name: "Google Test User",
                emailVerified: true,
            };
        }
    }

    // Parse JWT structure
    const parts = idToken.split(".");
    if (parts.length !== 3) {
        throw new AuthError("INVALID_TOKEN", "Malformed Google ID token format.", 401);
    }

    let payload: any;
    try {
        const payloadJson = Buffer.from(parts[1], "base64url").toString("utf-8");
        payload = JSON.parse(payloadJson);
    } catch {
        throw new AuthError("INVALID_TOKEN", "Could not parse Google ID token payload.", 401);
    }

    // 1. Verify Issuer
    const validIssuers = ["https://accounts.google.com", "accounts.google.com"];
    if (!payload.iss || !validIssuers.includes(payload.iss)) {
        throw new AuthError("INVALID_TOKEN", "Invalid Google token issuer.", 401);
    }

    // 2. Verify Audience (required in non-test environments)
    if (!googleClientId && process.env.NODE_ENV !== "test") {
        throw new AuthError("GOOGLE_NOT_CONFIGURED", "Google Sign-In is not configured on this server.", 503);
    }
    if (googleClientId && payload.aud !== googleClientId) {
        throw new AuthError("INVALID_TOKEN", "Token audience does not match configured Google Client ID.", 401);
    }

    // 3. Verify Expiry
    const nowSec = Math.floor(Date.now() / 1000);
    if (!payload.exp || typeof payload.exp !== "number" || payload.exp <= nowSec) {
        throw new AuthError("TOKEN_EXPIRED", "Google ID token has expired.", 401);
    }

    // 4. Verify Subject (Google User ID)
    if (!payload.sub || typeof payload.sub !== "string" || !payload.sub.trim()) {
        throw new AuthError("INVALID_TOKEN", "Google ID token missing valid subject claim (sub).", 401);
    }

    // 5. Verify Email & Email Verified
    if (!payload.email || typeof payload.email !== "string" || !payload.email.trim()) {
        throw new AuthError("INVALID_TOKEN", "Google ID token missing email claim.", 401);
    }

    const emailVerified = payload.email_verified === true || payload.email_verified === "true";
    if (!emailVerified) {
        throw new AuthError("EMAIL_NOT_VERIFIED", "Google email must be verified.", 401);
    }

    // 6. Cryptographic Signature Verification
    // First attempt local signature verification against Google's rotated JWKS public keys
    const localSigValid = await verifyGoogleTokenSignature(idToken);
    if (!localSigValid) {
        // Fallback check against Google's authoritative tokeninfo endpoint
        try {
            const res = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`);
            if (!res.ok) {
                throw new Error("Token signature verification rejected by Google.");
            }
            const tokeninfoData = await res.json() as any;
            if (!tokeninfoData.sub || tokeninfoData.sub !== payload.sub) {
                throw new Error("Subject mismatch in Google tokeninfo verification.");
            }
        } catch {
            throw new AuthError("INVALID_SIGNATURE", "Google ID token cryptographic signature is invalid.", 401);
        }
    }

    return {
        googleId: payload.sub,
        email: payload.email.toLowerCase().trim(),
        name: payload.name || undefined,
        emailVerified: true,
    };
}

/**
 * Handle Google sign-in / sign-up.
 */
export async function authenticateWithGoogle(input: {
    idToken: string;
    clientType?: "web" | "extension";
}): Promise<{ user: ReturnType<typeof sanitizeUser>; session: { token: string; expiresAt: string } }> {
    const verified = await verifyGoogleIdToken(input.idToken);

    // Check if user exists by Google ID
    let user = await findUserByGoogleId(verified.googleId);

    if (!user) {
        // Check if an account already exists with that email
        const existingByEmail = await findUserByEmail(verified.email);
        if (existingByEmail) {
            // Link Google ID to existing account
            await updateUser(existingByEmail.id, {
                name: existingByEmail.name || verified.name,
                googleId: verified.googleId,
                authProvider: "google",
            });
            user = (await findUserById(existingByEmail.id))!;
        } else {
            // Create fresh Google user
            user = await createUser({
                email: verified.email,
                name: verified.name || null,
                authProvider: "google",
                googleId: verified.googleId,
            });
        }
    }

    const token = generateSessionToken(input.clientType || "web");
    const expiresAt = calculateExpiry();
    await createSession({
        userId: user.id,
        token,
        clientType: input.clientType || "web",
        expiresAt,
    });

    return {
        user: sanitizeUser(user),
        session: { token, expiresAt },
    };
}

/**
 * Validate an active session token and enforce expiry.
 */
export async function validateSession(token: string): Promise<{ user: UserRecord; session: SessionRecord } | null> {
    if (!token || typeof token !== "string") return null;

    const sessionData = await findSessionByToken(token);
    if (!sessionData) return null;

    const now = new Date();
    const expiry = new Date(sessionData.expiresAt);

    if (expiry <= now) {
        await deleteSessionByToken(token);
        return null;
    }

    await touchSession(token);

    return {
        user: sessionData.user,
        session: {
            id: sessionData.id,
            userId: sessionData.userId,
            token: sessionData.token,
            clientType: sessionData.clientType,
            expiresAt: sessionData.expiresAt,
            createdAt: sessionData.createdAt,
            lastUsedAt: sessionData.lastUsedAt,
        },
    };
}

/**
 * Log out user by deleting the session token.
 */
export async function logoutUser(token: string): Promise<boolean> {
    if (!token) return false;
    return await deleteSessionByToken(token);
}

/**
 * Retrieve account settings and naming preferences.
 */
export async function getAccountSettings(userId: string) {
    const user = await findUserById(userId);
    if (!user) throw new AuthError("USER_NOT_FOUND", "User not found.", 404);

    const preferences = await getUserSettings(userId) || {};
    return { profile: sanitizeUser(user), preferences };
}

/**
 * Update account settings and preferences.
 */
export async function updateAccountSettings(
    userId: string,
    updates: { name?: string; preferences?: Record<string, any> }
) {
    const user = await findUserById(userId);
    if (!user) throw new AuthError("USER_NOT_FOUND", "User not found.", 404);

    if (updates.name !== undefined) {
        await updateUser(userId, { name: updates.name.trim() || undefined });
    }

    let preferences = await getUserSettings(userId) || {};
    if (updates.preferences && typeof updates.preferences === "object") {
        preferences = await saveUserSettings(userId, {
            ...preferences,
            ...updates.preferences,
        });
    }

    const updatedUser = await findUserById(userId);
    return { profile: sanitizeUser(updatedUser!), preferences };
}

/* =========================================================================
   Email OTP Registration Flow (Part 2)
   ========================================================================= */

const OTP_EXPIRY_MS = 10 * 60 * 1000;
const OTP_RESEND_COOLDOWN_MS = 60 * 1000;
const OTP_RATE_WINDOW_MS = 15 * 60 * 1000;
const OTP_MAX_REQUESTS_PER_WINDOW = 5;
const OTP_MAX_ATTEMPTS = 5;

function hashSecret(value: string): string {
    const salt = crypto.randomBytes(16).toString("hex");
    const digest = crypto.createHash("sha256").update(`${salt}:${value}`).digest("hex");
    return `${salt}:${digest}`;
}

function verifySecretHash(value: string, stored: string): boolean {
    const parts = stored.split(":");
    if (parts.length !== 2) return false;
    const [salt, expectedHex] = parts;
    const actualBuf = crypto.createHash("sha256").update(`${salt}:${value}`).digest();
    const expectedBuf = Buffer.from(expectedHex, "hex");
    if (actualBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

/**
 * Step 1: Request a single-use 6-digit email verification code.
 * Uses consistent responses that do not reveal whether the email is already registered.
 */
export async function requestEmailOtp(input: { email?: string }): Promise<{
    success: true;
    message: string;
    expiresInSeconds: number;
}> {
    const email = input.email?.trim().toLowerCase();
    if (!email || !EMAIL_REGEX.test(email)) {
        throw new AuthError("INVALID_EMAIL", "A valid email address is required.", 400);
    }

    if (!isEmailProviderConfigured()) {
        throw new AuthError(
            "EMAIL_NOT_CONFIGURED",
            "Email verification is not configured on this server. Set EMAIL_FROM and an email provider API key.",
            503
        );
    }

    const latest = await findLatestActiveOtpChallenge(email);
    if (latest) {
        const elapsed = Date.now() - new Date(latest.createdAt).getTime();
        if (elapsed < OTP_RESEND_COOLDOWN_MS) {
            const waitSec = Math.ceil((OTP_RESEND_COOLDOWN_MS - elapsed) / 1000);
            throw new AuthError(
                "RESEND_COOLDOWN",
                `Please wait ${waitSec} seconds before requesting another verification code.`,
                429
            );
        }
    }

    const windowStartIso = new Date(Date.now() - OTP_RATE_WINDOW_MS).toISOString();
    if (await countRecentOtpChallenges(email, windowStartIso) >= OTP_MAX_REQUESTS_PER_WINDOW) {
        throw new AuthError(
            "RATE_LIMIT_EXCEEDED",
            "Too many verification code requests. Please try again later.",
            429
        );
    }

    await invalidateActiveOtpChallenges(email);

    const code = crypto.randomInt(100000, 1000000).toString();
    const codeHash = hashSecret(code);
    const expiresAt = new Date(Date.now() + OTP_EXPIRY_MS).toISOString();

    const challenge = await createEmailOtpChallenge({
        email,
        codeHash,
        maxAttempts: OTP_MAX_ATTEMPTS,
        expiresAt,
    });

    try {
        await sendOtpEmail({ to: email, code, expiresMinutes: 10 });
    } catch (err: any) {
        await consumeOtpChallenge(challenge.id);
        if (err?.message === "EMAIL_NOT_CONFIGURED") {
            throw new AuthError(
                "EMAIL_NOT_CONFIGURED",
                "Email verification is not configured on this server.",
                503
            );
        }
        throw new AuthError(
            "EMAIL_DELIVERY_FAILED",
            "Could not deliver verification email. Please check email provider configuration.",
            502
        );
    }

    return {
        success: true,
        message: "If this email is eligible, a 6-digit verification code has been sent.",
        expiresInSeconds: Math.floor(OTP_EXPIRY_MS / 1000),
    };
}

/**
 * Step 2: Verify the 6-digit code and issue a short-lived single-use verification token.
 */
export async function verifyEmailOtp(input: { email?: string; code?: string }): Promise<{
    success: true;
    verificationToken: string;
}> {
    const email = input.email?.trim().toLowerCase();
    const code = input.code?.trim();

    if (!email || !EMAIL_REGEX.test(email)) {
        throw new AuthError("INVALID_EMAIL", "A valid email address is required.", 400);
    }
    if (!code || !/^\d{6}$/.test(code)) {
        throw new AuthError("INVALID_CODE", "A 6-digit verification code is required.", 400);
    }

    const challenge = await findLatestActiveOtpChallenge(email);
    if (!challenge || challenge.verifiedAt) {
        throw new AuthError("INVALID_OR_EXPIRED_CODE", "Verification code is invalid or has expired.", 400);
    }

    if (new Date(challenge.expiresAt).getTime() <= Date.now()) {
        await consumeOtpChallenge(challenge.id);
        throw new AuthError("CODE_EXPIRED", "Verification code has expired. Please request a new code.", 400);
    }

    if (challenge.attempts >= challenge.maxAttempts) {
        await consumeOtpChallenge(challenge.id);
        throw new AuthError("TOO_MANY_ATTEMPTS", "Too many failed attempts. Please request a new verification code.", 429);
    }

    const matched = verifySecretHash(code, challenge.codeHash);
    if (!matched) {
        const willLock = challenge.attempts + 1 >= challenge.maxAttempts;
        await incrementOtpAttempts(challenge.id, willLock);
        if (willLock) {
            throw new AuthError("TOO_MANY_ATTEMPTS", "Too many failed attempts. Please request a new verification code.", 429);
        }
        throw new AuthError("INVALID_OR_EXPIRED_CODE", "Verification code is invalid or has expired.", 400);
    }

    const verificationToken = `op_otp_${crypto.randomBytes(32).toString("hex")}`;
    const tokenHash = hashSecret(verificationToken);
    const completionExpiry = new Date(Date.now() + OTP_EXPIRY_MS).toISOString();
    await markOtpChallengeVerified(challenge.id, tokenHash, completionExpiry);

    return {
        success: true,
        verificationToken,
    };
}

/**
 * Step 3: Complete account creation after OTP verification and sign the user in.
 */
export async function completeEmailOtpRegistration(input: {
    email?: string;
    verificationToken?: string;
    password?: string;
    name?: string;
    clientType?: "web" | "extension";
}): Promise<{ user: ReturnType<typeof sanitizeUser>; session: { token: string; expiresAt: string } }> {
    const email = input.email?.trim().toLowerCase();
    const verificationToken = input.verificationToken?.trim();
    const password = input.password;

    if (!email || !EMAIL_REGEX.test(email)) {
        throw new AuthError("INVALID_EMAIL", "A valid email address is required.", 400);
    }
    if (!verificationToken) {
        throw new AuthError("INVALID_VERIFICATION_TOKEN", "Email verification is required before creating an account.", 400);
    }
    if (!password || password.length < 8) {
        throw new AuthError("WEAK_PASSWORD", "Password must be at least 8 characters long.", 400);
    }

    const challenge = await findLatestActiveOtpChallenge(email);
    if (
        !challenge ||
        !challenge.verifiedAt ||
        !challenge.verificationTokenHash ||
        new Date(challenge.expiresAt).getTime() <= Date.now() ||
        !verifySecretHash(verificationToken, challenge.verificationTokenHash)
    ) {
        throw new AuthError("INVALID_VERIFICATION_TOKEN", "Email verification has expired or is invalid. Please verify your email again.", 400);
    }

    // Single-use: reject existing accounts first, then consume the verified challenge.
    const existing = await findUserByEmail(email);
    if (existing) {
        throw new AuthError("EMAIL_EXISTS", "An account with this email address already exists. Please sign in.", 409);
    }

    await consumeOtpChallenge(challenge.id);

    const passwordHash = hashPassword(password);
    const user = await createUser({
        email,
        passwordHash,
        name: input.name?.trim() || null,
        authProvider: "local",
    });

    const token = generateSessionToken(input.clientType || "web");
    const expiresAt = calculateExpiry();
    await createSession({
        userId: user.id,
        token,
        clientType: input.clientType || "web",
        expiresAt,
    });

    return {
        user: sanitizeUser(user),
        session: { token, expiresAt },
    };
}
