import * as path from "path";

try {
    if (typeof process.loadEnvFile === "function") {
        process.loadEnvFile(path.resolve(__dirname, "../.env"));
    }
} catch {
    // .env is optional (e.g. when env vars are provided by the host/container)
}

import express from "express";
import cors, { CorsOptions } from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import swaggerUi from "swagger-ui-express";

import router from "./router";
import swaggerSpec from "./swagger";
import { optionalAuth } from "./auth/authMiddleware";
import { userRateLimiter } from "./userRateLimiter";
import { initializeDatabase } from "./db";

const app = express();

function errorResponse(code: string, message: string) {
    return {
        error: {
            code,
            message
        }
    };
}

function getAllowedOrigins(): string[] {
    const envOrigins = process.env.CORS_ORIGINS || "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000,http://127.0.0.1:3000";

    return envOrigins
        .split(",")
        .map(origin => origin.trim())
        .filter(Boolean);
}

function getApiRateLimitMax(): number {
    const configured = Number(process.env.OPENPLATE_RATE_LIMIT_MAX || process.env.RATE_LIMIT_MAX || "120");
    return Number.isFinite(configured) && configured > 0 ? configured : 120;
}
function sanitizeForLogs(value: unknown): unknown {
    if (value === null || value === undefined) {
        return value;
    }

    if (typeof value === "string") {
        const normalized = value.trim();
        if (normalized.length === 0) {
            return "";
        }

        const lower = normalized.toLowerCase();
        if (lower.includes("bearer ") || lower.includes("token=") || lower.includes("authorization")) {
            return "[REDACTED]";
        }

        if (normalized.includes("fileName") || normalized.includes("rawName") || normalized.includes("generatedName")) {
            return "[REDACTED]";
        }

        return normalized.length > 64 ? `${normalized.slice(0, 32)}...[REDACTED]` : normalized;
    }

    if (Array.isArray(value)) {
        return value.map(item => sanitizeForLogs(item));
    }

    if (typeof value === "object") {
        const sanitized: Record<string, unknown> = {};

        for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
            const keyLower = key.toLowerCase();
            if (
                ["authorization","cookie","set-cookie","x-api-key","api-key","token","password","secret","fileName","rawname","generatedname","raw_name","generated_name"].includes(keyLower)
            ) {
                sanitized[key] = "[REDACTED]";
                continue;
            }

            sanitized[key] = sanitizeForLogs(item);
        }

        return sanitized;
    }

    return value;
}

function logSafeError(message: string, meta: Record<string, unknown>): void {
    console.error(message, sanitizeForLogs(meta));
}

const corsOptions: CorsOptions = {
    origin: (origin: string | undefined, callback: (error: Error | null, allow?: boolean) => void) => {
        const allowedOrigins = getAllowedOrigins();

        if (!origin || allowedOrigins.includes(origin)) {
            callback(null, true);
            return;
        }

        callback(null, false);
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: false,
    maxAge: 600
};

const apiRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: (_req, _res) => getApiRateLimitMax(),
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
        res.status(429).json(errorResponse("RATE_LIMIT_EXCEEDED", "Too many requests"));
    }
});

/**
 * ---------------------------------------------------------
 * Middleware
 * ---------------------------------------------------------
 */

app.use(helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
    xPoweredBy: false
}));
app.use(cors(corsOptions));
app.options(/.*/, cors(corsOptions));
app.disable("x-powered-by");

// Parse JSON request bodies
app.use(express.json({
    strict: true,
    limit: "1mb"
}));

app.use("/api", apiRateLimiter);

// Optional auth peek: sets req.user if a valid Bearer token is present,
// without rejecting unauthenticated requests. This allows the per-user
// rate limiter to key on user ID when available.
app.use("/api", optionalAuth);

// Per-user rate limiter: runs after optionalAuth sets req.user.
// Skips unauthenticated requests (handled by the IP-based apiRateLimiter above).
app.use("/api", userRateLimiter);

/**
 * ---------------------------------------------------------
 * API Routes
 * ---------------------------------------------------------
 */

app.use(router);

/**
 * ---------------------------------------------------------
 * Swagger Documentation
 * ---------------------------------------------------------
 */

app.use(
    "/docs",
    swaggerUi.serve,
    swaggerUi.setup(swaggerSpec)
);

/**
 * ---------------------------------------------------------
 * Error Handling Middleware
 * ---------------------------------------------------------
 */

app.use((err: any, req: express.Request, res: express.Response, _next: express.NextFunction): void => {
    if (err instanceof SyntaxError && "status" in err && err.status === 400) {
        res.status(400).json(errorResponse("INVALID_JSON", "Invalid JSON payload"));
        return;
    }

    if (err && typeof err === "object" && "type" in err && err.type === "entity.too.large") {
        res.status(413).json(errorResponse("PAYLOAD_TOO_LARGE", "Request payload too large"));
        return;
    }

    if (err && typeof err === "object" && "status" in err && typeof err.status === "number") {
        if (err.status >= 400 && err.status < 500) {
            res.status(err.status).json(errorResponse("BAD_REQUEST", "Invalid request"));
            return;
        }
    }

    logSafeError("Internal Server Error", {
        method: req.method,
        path: req.originalUrl,
        headers: {
            authorization: req.headers.authorization ? "[REDACTED]" : undefined,
            cookie: req.headers.cookie ? "[REDACTED]" : undefined
        },
        body: sanitizeForLogs(req.body),
        query: sanitizeForLogs(req.query),
        error: {
            name: err?.name || "Error",
            message: err instanceof Error ? "Internal server error" : "Unknown error",
            code: err?.code,
            status: err?.status
        }
    });

    res.status(500).json(errorResponse("INTERNAL_SERVER_ERROR", "Internal server error"));
});

/**
 * ---------------------------------------------------------
 * Server
 * ---------------------------------------------------------
 */

const PORT = process.env.PORT || 3000;

// Only start the server when this file is run directly.
// This prevents Jest/Supertest from opening another server.
if (require.main === module) {
    initializeDatabase()
        .then(() => {
            app.listen(PORT, () => {
                console.log(
                    `Open Plate API running on http://localhost:${PORT}`
                );
                console.log(
                    `Swagger UI available at http://localhost:${PORT}/docs`
                );
            });
        })
        .catch(err => {
            console.error("Database initialization failed:", err);
            process.exit(1);
        });
}

export default app;