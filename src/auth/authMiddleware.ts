/**
 * Authentication Middleware (Phase 4, Task 4.1 & Task 4.3)
 */

import { Request, Response, NextFunction } from "express";
import { validateSession } from "./authService";
import { UserRecord, SessionRecord } from "../db";

// Extend Express Request to include authenticated user and session
declare global {
    namespace Express {
        interface Request {
            user?: UserRecord;
            session?: SessionRecord;
        }
    }
}

function errorResponse(code: string, message: string) {
    return {
        error: {
            code,
            message,
        },
    };
}

/**
 * Extracts Bearer token from Authorization header.
 */
export function extractBearerToken(req: Request): string | null {
    const authHeader = req.headers.authorization;
    if (!authHeader) return null;

    const parts = authHeader.split(" ");
    if (parts.length === 2 && parts[0].toLowerCase() === "bearer") {
        return parts[1].trim();
    }

    return null;
}

/**
 * Strict authentication guard.
 * Rejects with 401 if token is missing, invalid, or expired.
 */
export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
    const token = extractBearerToken(req);

    if (!token) {
        res.status(401).json(errorResponse("UNAUTHORIZED", "Authentication required. Please provide a valid Bearer token."));
        return;
    }

    const auth = await validateSession(token);
    if (!auth) {
        res.status(401).json(errorResponse("INVALID_SESSION", "Session token is invalid or has expired."));
        return;
    }

    req.user = auth.user;
    req.session = auth.session;
    next();
}

/**
 * Optional authentication middleware.
 * Attaches user if valid session exists; otherwise proceeds without error.
 */
export async function optionalAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
    const token = extractBearerToken(req);
    if (token) {
        const auth = await validateSession(token);
        if (auth) {
            req.user = auth.user;
            req.session = auth.session;
        }
    }
    next();
}
