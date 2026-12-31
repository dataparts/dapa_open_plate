/**
 * Focused Security Tests: Session Hashing & Google ID-Token Signature Verification
 */

import request from "supertest";
import crypto from "node:crypto";
import app from "../src/index";
import {
    clearAuthAndHistory,
    createSession,
    createUser,
    findSessionByToken,
    hashSessionToken,
    db,
} from "../src/db";
import { verifyGoogleIdToken } from "../src/auth/authService";

describe("Phase 4 Authentication Security Audit & Fixes", () => {
    beforeEach(() => {
        clearAuthAndHistory();
    });

    describe("1. Secure Bearer Session Token Storage in SQLite", () => {
        test("newly created sessions store only SHA-256 hash in SQLite, not raw token", () => {
            const user = createUser({ email: "secure_session@example.com" });
            const rawToken = "op_sess_super_secret_plaintext_token_12345";

            createSession({
                userId: user.id,
                token: rawToken,
                expiresAt: new Date(Date.now() + 3600 * 1000).toISOString(),
            });

            // Inspect the raw database row directly
            const rawRow = db.prepare(`SELECT token FROM sessions WHERE user_id = ?`).get(user.id) as any;

            expect(rawRow).toBeDefined();
            // Raw token must NEVER appear in SQLite!
            expect(rawRow.token).not.toBe(rawToken);
            // Stored value must be the exact SHA-256 hex digest
            expect(rawRow.token).toBe(hashSessionToken(rawToken));

            // findSessionByToken correctly finds and resolves the session using the raw token
            const resolved = findSessionByToken(rawToken);
            expect(resolved).toBeDefined();
            expect(resolved?.userId).toBe(user.id);
        });

        test("safely preserves compatibility with legacy raw sessions and auto-migrates them to hash", () => {
            const user = createUser({ email: "legacy_session@example.com" });
            const legacyRawToken = "op_sess_legacy_plaintext_token_67890";
            const sessionId = crypto.randomUUID();
            const now = new Date().toISOString();

            // Simulate a pre-existing legacy session created before hashing was introduced
            db.prepare(`
                INSERT INTO sessions (id, user_id, token, client_type, expires_at, created_at, last_used_at)
                VALUES (?, ?, ?, 'web', ?, ?, ?)
            `).run(sessionId, user.id, legacyRawToken, new Date(Date.now() + 3600 * 1000).toISOString(), now, now);

            // Verify it was stored plaintext initially
            let stored = db.prepare(`SELECT token FROM sessions WHERE id = ?`).get(sessionId) as any;
            expect(stored.token).toBe(legacyRawToken);

            // When user presents the legacy raw token, findSessionByToken matches it
            const resolved = findSessionByToken(legacyRawToken);
            expect(resolved).toBeDefined();
            expect(resolved?.userId).toBe(user.id);

            // Backward compatibility auto-migration: row in DB is now securely upgraded to SHA-256 hash!
            stored = db.prepare(`SELECT token FROM sessions WHERE id = ?`).get(sessionId) as any;
            expect(stored.token).toBe(hashSessionToken(legacyRawToken));
            expect(stored.token).not.toBe(legacyRawToken);
        });
    });

    describe("2. Google ID-Token Verification & Production Safeguards", () => {
        const originalEnv = process.env.NODE_ENV;
        const originalClientId = process.env.GOOGLE_CLIENT_ID;

        beforeEach(() => {
            delete process.env.GOOGLE_CLIENT_ID;
        });

        afterEach(() => {
            process.env.NODE_ENV = originalEnv;
            if (originalClientId !== undefined) {
                process.env.GOOGLE_CLIENT_ID = originalClientId;
            } else {
                delete process.env.GOOGLE_CLIENT_ID;
            }
        });

        test("STRICT PRODUCTION GUARD: simulated tokens are strictly rejected in production", async () => {
            process.env.NODE_ENV = "production";

            await expect(verifyGoogleIdToken("mock_google_sub123_user@example.com")).rejects.toThrow(
                /Simulated tokens are strictly prohibited in production/
            );
        });

        test("rejects malformed token strings", async () => {
            await expect(verifyGoogleIdToken("not.a.valid.jwt.format")).rejects.toThrow(
                /Malformed Google ID token format/
            );
        });

        test("rejects token with invalid issuer", async () => {
            const invalidHeader = Buffer.from(JSON.stringify({ alg: "RS256", kid: "key1" })).toString("base64url");
            const invalidPayload = Buffer.from(
                JSON.stringify({
                    iss: "https://evil-issuer.com",
                    aud: "valid-client-id",
                    sub: "sub123",
                    email: "test@example.com",
                    email_verified: true,
                    exp: Math.floor(Date.now() / 1000) + 3600,
                })
            ).toString("base64url");
            const fakeSig = Buffer.from("fake-signature").toString("base64url");

            const forgedToken = `${invalidHeader}.${invalidPayload}.${fakeSig}`;
            await expect(verifyGoogleIdToken(forgedToken)).rejects.toThrow(/Invalid Google token issuer/);
        });

        test("rejects token with wrong audience", async () => {
            process.env.GOOGLE_CLIENT_ID = "expected-client-id";

            const header = Buffer.from(JSON.stringify({ alg: "RS256", kid: "key1" })).toString("base64url");
            const payload = Buffer.from(
                JSON.stringify({
                    iss: "https://accounts.google.com",
                    aud: "wrong-client-id",
                    sub: "sub123",
                    email: "test@example.com",
                    email_verified: true,
                    exp: Math.floor(Date.now() / 1000) + 3600,
                })
            ).toString("base64url");
            const fakeSig = Buffer.from("fake-sig").toString("base64url");

            await expect(verifyGoogleIdToken(`${header}.${payload}.${fakeSig}`)).rejects.toThrow(
                /Token audience does not match/
            );
        });

        test("rejects expired Google ID token", async () => {
            const header = Buffer.from(JSON.stringify({ alg: "RS256", kid: "key1" })).toString("base64url");
            const payload = Buffer.from(
                JSON.stringify({
                    iss: "https://accounts.google.com",
                    aud: "client-id",
                    sub: "sub123",
                    email: "test@example.com",
                    email_verified: true,
                    exp: Math.floor(Date.now() / 1000) - 300, // expired 5 mins ago
                })
            ).toString("base64url");
            const fakeSig = Buffer.from("fake-sig").toString("base64url");

            await expect(verifyGoogleIdToken(`${header}.${payload}.${fakeSig}`)).rejects.toThrow(
                /Google ID token has expired/
            );
        });

        test("rejects token missing subject (sub)", async () => {
            const header = Buffer.from(JSON.stringify({ alg: "RS256", kid: "key1" })).toString("base64url");
            const payload = Buffer.from(
                JSON.stringify({
                    iss: "https://accounts.google.com",
                    aud: "client-id",
                    email: "test@example.com",
                    email_verified: true,
                    exp: Math.floor(Date.now() / 1000) + 3600,
                })
            ).toString("base64url");
            const fakeSig = Buffer.from("fake-sig").toString("base64url");

            await expect(verifyGoogleIdToken(`${header}.${payload}.${fakeSig}`)).rejects.toThrow(
                /missing valid subject claim/
            );
        });

        test("rejects token with invalid cryptographic signature", async () => {
            const header = Buffer.from(JSON.stringify({ alg: "RS256", kid: "non-existent-kid" })).toString("base64url");
            const payload = Buffer.from(
                JSON.stringify({
                    iss: "https://accounts.google.com",
                    aud: "client-id",
                    sub: "sub123",
                    email: "test@example.com",
                    email_verified: true,
                    exp: Math.floor(Date.now() / 1000) + 3600,
                })
            ).toString("base64url");
            const fakeSig = Buffer.from("invalid-crypto-signature-bytes").toString("base64url");

            await expect(verifyGoogleIdToken(`${header}.${payload}.${fakeSig}`)).rejects.toThrow(
                /signature/i
            );
        });
    });
});
