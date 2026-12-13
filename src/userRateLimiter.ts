/**
 * Per-user rate limiter for authenticated OpenPlate endpoints.
 *
 * Keys by authenticated user ID (set by requireAuth middleware) when available;
 * falls back to IPv6-safe ipKeyGenerator for unauthenticated requests.
 *
 * Default: 60 requests per minute per authenticated user.
 * Override with OPENPLATE_USER_RATE_LIMIT_MAX environment variable.
 */
import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import { Request } from "express";
import { UserRecord } from "./db";

export function getUserRateLimitMax(): number {
    const configured = Number(process.env.OPENPLATE_USER_RATE_LIMIT_MAX || "60");
    return Number.isFinite(configured) && configured > 0 ? configured : 60;
}

function errorResponse(code: string, message: string) {
    return { error: { code, message } };
}

/**
 * Derives the rate limit key for a request:
 * - Authenticated: keyed by user ID (`user:${user.id}`)
 * - Unauthenticated: falls back to express-rate-limit's ipKeyGenerator for proper IPv6 subnet normalization
 */
export function getUserRateLimitKey(req: Request): string {
    const user = (req as Request & { user?: UserRecord }).user;
    if (user && typeof user.id === "string") {
        return `user:${user.id}`;
    }
    return ipKeyGenerator(req.ip || "unknown");
}

/**
 * Middleware: per-user rate limiter.
 * Apply to any router or route that uses `requireAuth`.
 * Unauthenticated requests pass through (IP-based global limiter still applies).
 */
export const userRateLimiter = rateLimit({
    windowMs: 60 * 1000, // 1-minute sliding window
    max: (_req, _res) => getUserRateLimitMax(),
    keyGenerator: getUserRateLimitKey,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
        res.status(429).json(errorResponse(
            "RATE_LIMIT_EXCEEDED",
            "Too many requests. Please slow down."
        ));
    },
    skip: (req: Request) => {
        // Only rate-limit authenticated requests; unauthenticated ones
        // are handled by the global IP-based limiter in index.ts.
        const user = (req as Request & { user?: UserRecord }).user;
        return !user;
    }
});
