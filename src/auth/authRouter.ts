/**
 * OpenPlate Authentication Router (Phase 4, Tasks 4.1 & 4.4)
 */

import { Router, Request, Response, NextFunction } from "express";
import {
    registerUser,
    loginUser,
    authenticateWithGoogle,
    logoutUser,
    getAccountSettings,
    updateAccountSettings,
    requestEmailOtp,
    verifyEmailOtp,
    completeEmailOtpRegistration,
    AuthError,
} from "./authService";
import { isEmailProviderConfigured } from "./emailProvider";
import { requireAuth, extractBearerToken } from "./authMiddleware";
import { deleteUserById } from "../db";

const router = Router();

function errorResponse(code: string, message: string) {
    return {
        error: {
            code,
            message,
        },
    };
}

/**
 * GET /api/v1/auth/config
 * Public auth configuration for clients (e.g. indicates whether Google OAuth credentials are configured).
 */
router.get("/api/v1/auth/config", async (_req: Request, res: Response): Promise<void> => {
    const googleClientId = process.env.GOOGLE_CLIENT_ID || null;
    res.status(200).json({
        googleAuthEnabled: Boolean(googleClientId),
        googleClientId,
        emailOtpEnabled: isEmailProviderConfigured(),
    });
});

/**
 * @openapi
 * /api/v1/auth/otp/request:
 *   post:
 *     summary: Request an email OTP verification code for OpenPlate registration
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email]
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *     responses:
 *       200:
 *         description: Verification code sent if eligible (does not disclose registration status)
 *       429:
 *         description: Resend cooldown or rate limit exceeded
 *       503:
 *         description: Email delivery is not configured on the server
 */
router.post("/api/v1/auth/otp/request", async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const { email } = req.body || {};
        const result = await requestEmailOtp({ email });
        res.status(200).json(result);
    } catch (err: any) {
        if (err instanceof AuthError) {
            res.status(err.status).json(errorResponse(err.code, err.message));
            return;
        }
        next(err);
    }
});

/**
 * @openapi
 * /api/v1/auth/otp/verify:
 *   post:
 *     summary: Verify a 6-digit email OTP code and obtain a short-lived registration token
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, code]
 *             properties:
 *               email:
 *                 type: string
 *               code:
 *                 type: string
 *     responses:
 *       200:
 *         description: Code verified; returns single-use verificationToken
 *       400:
 *         description: Invalid or expired verification code
 *       429:
 *         description: Too many failed attempts
 */
router.post("/api/v1/auth/otp/verify", async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const { email, code } = req.body || {};
        const result = await verifyEmailOtp({ email, code });
        res.status(200).json(result);
    } catch (err: any) {
        if (err instanceof AuthError) {
            res.status(err.status).json(errorResponse(err.code, err.message));
            return;
        }
        next(err);
    }
});

/**
 * @openapi
 * /api/v1/auth/otp/complete:
 *   post:
 *     summary: Complete OpenPlate account registration after OTP verification
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, verificationToken, password]
 *             properties:
 *               email:
 *                 type: string
 *               verificationToken:
 *                 type: string
 *               password:
 *                 type: string
 *                 minLength: 8
 *               name:
 *                 type: string
 *     responses:
 *       201:
 *         description: Account created and signed in
 *       400:
 *         description: Invalid verification token or weak password
 *       409:
 *         description: Account already exists
 */
router.post("/api/v1/auth/otp/complete", async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const { email, verificationToken, password, name } = req.body || {};
        const result = await completeEmailOtpRegistration({
            email,
            verificationToken,
            password,
            name,
            clientType: "web",
        });
        res.status(201).json({
            success: true,
            user: result.user,
            session: result.session,
        });
    } catch (err: any) {
        if (err instanceof AuthError) {
            res.status(err.status).json(errorResponse(err.code, err.message));
            return;
        }
        next(err);
    }
});

/**
 * POST /api/v1/auth/register
 * Register a new user account.
 */
router.post("/api/v1/auth/register", async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const { email, password, name } = req.body || {};
        const result = await registerUser({ email, password, name, clientType: "web" });
        res.status(201).json({
            success: true,
            user: result.user,
            session: result.session,
        });
    } catch (err: any) {
        if (err instanceof AuthError) {
            res.status(err.status).json(errorResponse(err.code, err.message));
            return;
        }
        next(err);
    }
});

/**
 * POST /api/v1/auth/login
 * Log in with email and password.
 */
router.post("/api/v1/auth/login", async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const { email, password } = req.body || {};
        const result = await loginUser({ email, password, clientType: "web" });
        res.status(200).json({
            success: true,
            user: result.user,
            session: result.session,
        });
    } catch (err: any) {
        if (err instanceof AuthError) {
            res.status(err.status).json(errorResponse(err.code, err.message));
            return;
        }
        next(err);
    }
});

/**
 * POST /api/v1/auth/google
 * Authenticate with a Google ID token.
 */
router.post("/api/v1/auth/google", async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const { idToken } = req.body || {};
        if (!idToken) {
            res.status(400).json(errorResponse("MISSING_TOKEN", "Google idToken is required."));
            return;
        }
        const result = await authenticateWithGoogle({ idToken, clientType: "web" });
        res.status(200).json({
            success: true,
            user: result.user,
            session: result.session,
        });
    } catch (err: any) {
        if (err instanceof AuthError) {
            res.status(err.status).json(errorResponse(err.code, err.message));
            return;
        }
        next(err);
    }
});

/**
 * POST /api/v1/auth/logout
 * Log out and revoke active session.
 */
router.post("/api/v1/auth/logout", requireAuth, async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const token = extractBearerToken(req);
        if (token) {
            await logoutUser(token);
        }
        res.status(200).json({
            success: true,
            message: "Successfully logged out.",
        });
    } catch (err) {
        next(err);
    }
});

/**
 * GET /api/v1/auth/me
 * Get current authenticated user profile and settings.
 */
router.get("/api/v1/auth/me", requireAuth, async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const settings = await getAccountSettings(req.user!.id);
        res.status(200).json({
            success: true,
            user: settings.profile,
            preferences: settings.preferences,
        });
    } catch (err: any) {
        if (err instanceof AuthError) {
            res.status(err.status).json(errorResponse(err.code, err.message));
            return;
        }
        next(err);
    }
});

/**
 * PATCH /api/v1/auth/settings
 * Update account name or saved naming preferences.
 */
router.patch("/api/v1/auth/settings", requireAuth, async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const { name, preferences } = req.body || {};
        const result = await updateAccountSettings(req.user!.id, { name, preferences });
        res.status(200).json({
            success: true,
            user: result.profile,
            preferences: result.preferences,
        });
    } catch (err: any) {
        if (err instanceof AuthError) {
            res.status(err.status).json(errorResponse(err.code, err.message));
            return;
        }
        next(err);
    }
});

/* =========================================================================
   Task 4.4: Extension Dedicated Authentication Endpoints
   ========================================================================= */

/**
 * POST /api/v1/auth/extension/login
 * Dedicated sign-in endpoint for browser extensions.
 */
router.post("/api/v1/auth/extension/login", async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const { email, password, idToken } = req.body || {};

        let result;
        if (idToken) {
            result = await authenticateWithGoogle({ idToken, clientType: "extension" });
        } else {
            result = await loginUser({ email, password, clientType: "extension" });
        }

        res.status(200).json({
            success: true,
            clientType: "extension",
            user: result.user,
            session: result.session,
        });
    } catch (err: any) {
        if (err instanceof AuthError) {
            res.status(err.status).json(errorResponse(err.code, err.message));
            return;
        }
        next(err);
    }
});

/**
 * POST /api/v1/auth/extension/logout
 * Dedicated logout endpoint for browser extensions.
 */
router.post("/api/v1/auth/extension/logout", requireAuth, async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const token = extractBearerToken(req);
        if (token) {
            await logoutUser(token);
        }
        res.status(200).json({
            success: true,
            message: "Extension session terminated.",
        });
    } catch (err) {
        next(err);
    }
});

/**
 * GET /api/v1/auth/extension/session
 * Check and validate extension session.
 */
router.get("/api/v1/auth/extension/session", requireAuth, async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const settings = await getAccountSettings(req.user!.id);
        res.status(200).json({
            success: true,
            authenticated: true,
            clientType: req.session!.clientType,
            expiresAt: req.session!.expiresAt,
            user: settings.profile,
            preferences: settings.preferences,
        });
    } catch (err: any) {
        if (err instanceof AuthError) {
            res.status(err.status).json(errorResponse(err.code, err.message));
            return;
        }
        next(err);
    }
});

/**
 * DELETE /api/v1/auth/account
 * Permanent account and data deletion (Task 4.7)
 * Cascades to delete all sessions, history records, and settings.
 */
router.delete("/api/v1/auth/account", requireAuth, async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const userId = req.user!.id;
        await deleteUserById(userId);
        res.status(200).json({
            success: true,
            message: "Account and all associated records permanently deleted.",
        });
    } catch (err) {
        next(err);
    }
});

export default router;
