/**
 * OpenPlate History API Router (Phase 4, Task 4.3)
 *
 * Implements authenticated endpoints:
 * - POST /api/v1/history: Store standardized history record (scoped strictly to req.user.id).
 * - GET /api/v1/history: Paginated and searchable history records (scoped strictly to req.user.id).
 * - DELETE /api/v1/history/:id: Delete an individual record (strictly verified against req.user.id).
 */

import { Router, Request, Response, NextFunction } from "express";
import { requireAuth } from "../auth/authMiddleware";
import {
    createHistoryRecord,
    getHistoryRecordsByUserId,
    getHistoryRecordById,
    deleteHistoryRecordById,
    deleteAllHistoryByUserId,
    syncHistoryRecords,
} from "../db";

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
 * Clean domain names and sanitize filenames to avoid storing full URLs or credentials.
 */
function sanitizeDomain(domain?: string | null): string | null {
    if (!domain || typeof domain !== "string") return null;
    try {
        if (domain.startsWith("http://") || domain.startsWith("https://")) {
            const parsed = new URL(domain);
            return parsed.hostname.toLowerCase().replace(/^www\./, "");
        }
    } catch {
        // Not a full URL, clean as hostname string
    }
    return domain.toLowerCase().trim().replace(/^www\./, "");
}

/**
 * POST /api/v1/history
 * Store a history record.
 *
 * CRITICAL SECURITY INVARIANT:
 * Scoped strictly to the authenticated user (req.user.id).
 * Any 'userId' or 'user_id' supplied in req.body is completely ignored.
 */
router.post("/api/v1/history", requireAuth, async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const body = req.body || {};
        const { rawName, standardizedName, domain, mode, isCanonical } = body;

        if (!rawName || typeof rawName !== "string" || !rawName.trim()) {
            res.status(400).json(errorResponse("MISSING_FIELD", "rawName is required and must be a non-empty string."));
            return;
        }

        if (!standardizedName || typeof standardizedName !== "string" || !standardizedName.trim()) {
            res.status(400).json(errorResponse("MISSING_FIELD", "standardizedName is required and must be a non-empty string."));
            return;
        }

        const cleanRawName = rawName.trim();
        const cleanStandardizedName = standardizedName.trim();
        const cleanDomain = sanitizeDomain(domain);
        const cleanMode = typeof mode === "string" ? mode.trim() : null;

        const record = createHistoryRecord({
            userId: req.user!.id, // Strictly bound to authenticated user
            rawName: cleanRawName,
            standardizedName: cleanStandardizedName,
            domain: cleanDomain,
            mode: cleanMode,
            isCanonical: isCanonical === undefined ? true : Boolean(isCanonical),
        });

        res.status(201).json({
            success: true,
            record,
        });
    } catch (err) {
        next(err);
    }
});

/**
 * GET /api/v1/history
 * Retrieve paginated history records for the authenticated user, with optional search.
 */
router.get("/api/v1/history", requireAuth, async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const page = parseInt(String(req.query.page || "1"), 10) || 1;
        const limit = parseInt(String(req.query.limit || "20"), 10) || 20;
        const search = typeof req.query.q === "string" ? req.query.q.trim() : undefined;

        const result = getHistoryRecordsByUserId(req.user!.id, {
            page,
            limit,
            search,
        });

        res.status(200).json({
            records: result.records,
            pagination: {
                page: result.page,
                limit: result.limit,
                totalRecords: result.totalRecords,
                totalPages: result.totalPages,
            },
        });
    } catch (err) {
        next(err);
    }
});

/**
 * DELETE /api/v1/history/:id
 * Delete an individual record owned by the authenticated user.
 */
router.delete("/api/v1/history/:id", requireAuth, async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const id = req.params.id;
        if (!id || typeof id !== "string") {
            res.status(400).json(errorResponse("INVALID_ID", "Record ID is required."));
            return;
        }

        // Check if record exists and belongs to the user
        const existing = getHistoryRecordById(id, req.user!.id);
        if (!existing) {
            // Return 404 to preserve isolation (does not reveal if the record belongs to another user)
            res.status(404).json(errorResponse("RECORD_NOT_FOUND", "History record not found."));
            return;
        }

        const deleted = deleteHistoryRecordById(id, req.user!.id);
        if (!deleted) {
            res.status(404).json(errorResponse("RECORD_NOT_FOUND", "History record not found."));
            return;
        }

        res.status(200).json({
            success: true,
            message: "History record deleted successfully.",
        });
    } catch (err) {
        next(err);
    }
});

/**
 * POST /api/v1/history/sync
 * Bidirectional history synchronization (Task 4.5)
 *
 * Requirements:
 * - Scoped strictly to authenticated user (req.user.id).
 * - Never syncs full URLs or file byte contents.
 * - Resolves duplicates and conflicts deterministically.
 * - Returns new/updated server records for local reconciliation.
 */
router.post("/api/v1/history/sync", requireAuth, async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const { clientRecords, lastSyncTimestamp } = req.body || {};
        const recordsToSync = Array.isArray(clientRecords) ? clientRecords : [];

        // Validate and sanitize records
        const sanitizedClientRecords = recordsToSync
            .filter((r) => r && typeof r === "object" && typeof r.rawName === "string" && typeof r.standardizedName === "string")
            .map((r) => ({
                id: typeof r.id === "string" ? r.id : undefined,
                rawName: r.rawName.trim(),
                standardizedName: r.standardizedName.trim(),
                domain: sanitizeDomain(r.domain),
                mode: typeof r.mode === "string" ? r.mode.trim() : null,
                isCanonical: r.isCanonical === undefined ? true : Boolean(r.isCanonical),
                createdAt: typeof r.timestamp === "string" ? r.timestamp : typeof r.createdAt === "string" ? r.createdAt : undefined,
            }));

        const result = syncHistoryRecords(req.user!.id, sanitizedClientRecords, lastSyncTimestamp);

        res.status(200).json({
            success: true,
            serverRecords: result.serverRecords,
            syncedAt: result.syncedAt,
            countSynced: sanitizedClientRecords.length,
        });
    } catch (err) {
        next(err);
    }
});

/**
 * GET /api/v1/history/export
 * Export user history as JSON or CSV (Task 4.6 & Task 4.7)
 */
router.get("/api/v1/history/export", requireAuth, async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const format = String(req.query.format || "json").toLowerCase();
        const result = getHistoryRecordsByUserId(req.user!.id, { limit: 1000, page: 1 });

        if (format === "csv") {
            const headers = ["id", "timestamp", "domain", "mode", "isCanonical", "rawName", "standardizedName"];
            const rows = result.records.map((r) => [
                r.id,
                r.createdAt,
                r.domain || "",
                r.mode || "",
                r.isCanonical ? "true" : "false",
                `"${r.rawName.replace(/"/g, '""')}"`,
                `"${r.standardizedName.replace(/"/g, '""')}"`,
            ].join(","));

            res.setHeader("Content-Type", "text/csv");
            res.setHeader("Content-Disposition", 'attachment; filename="openplate_history.csv"');
            res.status(200).send([headers.join(","), ...rows].join("\n"));
            return;
        }

        // Default: JSON export
        res.setHeader("Content-Type", "application/json");
        res.setHeader("Content-Disposition", 'attachment; filename="openplate_history.json"');
        res.status(200).json({
            userId: req.user!.id,
            exportedAt: new Date().toISOString(),
            totalRecords: result.totalRecords,
            records: result.records,
        });
    } catch (err) {
        next(err);
    }
});

/**
 * DELETE /api/v1/history
 * Clear all history for the authenticated user (Task 4.6 & Task 4.7)
 */
router.delete("/api/v1/history", requireAuth, async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const deletedCount = deleteAllHistoryByUserId(req.user!.id);
        res.status(200).json({
            success: true,
            message: "All history records deleted successfully.",
            deletedCount,
        });
    } catch (err) {
        next(err);
    }
});

export default router;
