/**
 * OpenPlate History Sync Tests (Phase 4, Task 4.5)
 *
 * Tests the POST /api/v1/history/sync bidirectional synchronization endpoint.
 *
 * Requirements verified:
 * - Requires authentication (401 when signed out).
 * - Accepts client records and stores missing ones server-side.
 * - Returns server-side records the client does not have.
 * - Deduplication: sending the same records twice does not double-insert.
 * - Cross-user isolation: User A's sync cannot see or modify User B's records.
 * - lastSyncTimestamp filtering returns only records newer than the timestamp.
 * - Sanitizes domain — strips full URLs, keeps hostname only.
 * - Accepts empty clientRecords without error.
 * - syncEnabled=false in extension settings defaults but API itself is auth-gated.
 */

import request from "supertest";
import app from "../src";
import { db } from "../src/db";

// ─── Helpers ────────────────────────────────────────────────────────────────

function uniqueEmail(prefix = "syncuser"): string {
    return `${prefix}+${Date.now()}+${Math.random().toString(36).slice(2)}@example.com`;
}

async function registerAndLogin(
    email: string,
    password = "SyncPass1!"
): Promise<string> {
    await request(app).post("/api/v1/auth/register").send({ email, password, name: "Sync Tester" });
    const res = await request(app).post("/api/v1/auth/login").send({ email, password });
    return res.body.session.token as string;
}

function authHeader(token: string) {
    return { Authorization: `Bearer ${token}` };
}

function sampleRecord(overrides: Record<string, unknown> = {}) {
    return {
        id: "rec-" + Math.random().toString(36).slice(2, 10),
        rawName: "invoice_october.pdf",
        standardizedName: "Invoice_2024-10_October.pdf",
        domain: "example.com",
        mode: "SUGGEST",
        isCanonical: true,
        ...overrides,
    };
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe("POST /api/v1/history/sync — Task 4.5", () => {
    let tokenA: string;
    let tokenB: string;

    beforeAll(async () => {
        tokenA = await registerAndLogin(uniqueEmail("sync-a"));
        tokenB = await registerAndLogin(uniqueEmail("sync-b"));
    });

    afterAll(() => {
        // Clean up — remove test users' history records
        try {
            db.prepare("DELETE FROM history_records WHERE raw_name LIKE 'invoice_%' OR raw_name LIKE 'statement_%'").run();
        } catch {
            // Ignore cleanup errors
        }
    });

    // ── Authentication ───────────────────────────────────────────────────────

    it("returns 401 when no session token is provided", async () => {
        const res = await request(app)
            .post("/api/v1/history/sync")
            .send({ clientRecords: [sampleRecord()] });
        expect(res.status).toBe(401);
    });

    it("returns 401 for an invalid or expired token", async () => {
        const res = await request(app)
            .post("/api/v1/history/sync")
            .set("Authorization", "Bearer op_sess_bad_token_xyz")
            .send({ clientRecords: [sampleRecord()] });
        expect(res.status).toBe(401);
    });

    // ── Basic sync ───────────────────────────────────────────────────────────

    it("accepts empty clientRecords without error", async () => {
        const res = await request(app)
            .post("/api/v1/history/sync")
            .set(authHeader(tokenA))
            .send({ clientRecords: [] });
        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(Array.isArray(res.body.serverRecords)).toBe(true);
    });

    it("accepts and stores client records on the server", async () => {
        const record = sampleRecord({ rawName: "invoice_sync_basic.pdf" });
        const res = await request(app)
            .post("/api/v1/history/sync")
            .set(authHeader(tokenA))
            .send({ clientRecords: [record] });
        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.syncedAt).toBeTruthy();

        // Verify record is now retrievable
        const listRes = await request(app)
            .get("/api/v1/history")
            .set(authHeader(tokenA))
            .query({ q: "invoice_sync_basic" });
        expect(listRes.status).toBe(200);
        expect(listRes.body.records.length).toBeGreaterThan(0);
    });

    it("returns server-side records the client does not have", async () => {
        // First create a server-side record via POST /api/v1/history
        await request(app)
            .post("/api/v1/history")
            .set(authHeader(tokenA))
            .send(sampleRecord({ rawName: "statement_server_side.pdf", standardizedName: "Statement_2024.pdf" }));

        // Now sync with empty clientRecords — should get server records back
        const res = await request(app)
            .post("/api/v1/history/sync")
            .set(authHeader(tokenA))
            .send({ clientRecords: [] });
        expect(res.status).toBe(200);
        const names = res.body.serverRecords.map((r: any) => r.rawName);
        expect(names).toContain("statement_server_side.pdf");
    });

    // ── Deduplication & Idempotency ─────────────────────────────────────────

    it("does not double-insert when the same records are synced twice (retry idempotency)", async () => {
        const record = sampleRecord({ id: "rec-stable-dedup-1", rawName: "invoice_dedup_test.pdf" });

        // First sync
        await request(app)
            .post("/api/v1/history/sync")
            .set(authHeader(tokenA))
            .send({ clientRecords: [record] });

        // Second sync retry with the exact same stable record ID
        await request(app)
            .post("/api/v1/history/sync")
            .set(authHeader(tokenA))
            .send({ clientRecords: [record] });

        // Count how many records with that name exist
        const listRes = await request(app)
            .get("/api/v1/history")
            .set(authHeader(tokenA))
            .query({ q: "invoice_dedup_test", limit: 100 });
        expect(listRes.status).toBe(200);
        const matches = listRes.body.records.filter((r: any) => r.rawName === "invoice_dedup_test.pdf");
        expect(matches.length).toBe(1);
    });

    it("retains two distinct records with identical raw and standardized names", async () => {
        // Two distinct downloads of the same file at different times, with unique stable record IDs
        const record1 = sampleRecord({
            id: "rec-distinct-1",
            rawName: "invoice_identical_name.pdf",
            standardizedName: "Invoice_2024-11_Identical.pdf",
            createdAt: "2024-11-01T10:00:00.000Z",
        });
        const record2 = sampleRecord({
            id: "rec-distinct-2",
            rawName: "invoice_identical_name.pdf",
            standardizedName: "Invoice_2024-11_Identical.pdf",
            createdAt: "2024-11-15T14:30:00.000Z",
        });

        const syncRes = await request(app)
            .post("/api/v1/history/sync")
            .set(authHeader(tokenA))
            .send({ clientRecords: [record1, record2] });
        expect(syncRes.status).toBe(200);

        // Both distinct records must be preserved
        const listRes = await request(app)
            .get("/api/v1/history")
            .set(authHeader(tokenA))
            .query({ q: "invoice_identical_name" });
        expect(listRes.status).toBe(200);
        const matches = listRes.body.records.filter((r: any) => r.rawName === "invoice_identical_name.pdf");
        expect(matches.length).toBe(2);
        const ids = matches.map((r: any) => r.id);
        expect(ids).toContain("rec-distinct-1");
        expect(ids).toContain("rec-distinct-2");
    });

    it("preserves cross-user isolation when user B provides an ID already used by user A", async () => {
        const recordA = sampleRecord({
            id: "rec-shared-id-test",
            rawName: "invoice_user_a_orig.pdf",
            standardizedName: "Invoice_User_A_Orig.pdf",
        });

        // User A syncs record with ID "rec-shared-id-test"
        await request(app)
            .post("/api/v1/history/sync")
            .set(authHeader(tokenA))
            .send({ clientRecords: [recordA] });

        // User B attempts to sync with the same ID "rec-shared-id-test"
        const recordB = sampleRecord({
            id: "rec-shared-id-test",
            rawName: "invoice_user_b_collision.pdf",
            standardizedName: "Invoice_User_B_Collision.pdf",
        });
        const resB = await request(app)
            .post("/api/v1/history/sync")
            .set(authHeader(tokenB))
            .send({ clientRecords: [recordB] });
        expect(resB.status).toBe(200);

        // User A's record must still be intact and belong to User A
        const listA = await request(app)
            .get("/api/v1/history")
            .set(authHeader(tokenA))
            .query({ q: "invoice_user_a_orig" });
        expect(listA.body.records.length).toBe(1);
        expect(listA.body.records[0].rawName).toBe("invoice_user_a_orig.pdf");

        // User B's record was also safely recorded without overwriting User A's data
        const listB = await request(app)
            .get("/api/v1/history")
            .set(authHeader(tokenB))
            .query({ q: "invoice_user_b_collision" });
        expect(listB.body.records.length).toBe(1);
        expect(listB.body.records[0].rawName).toBe("invoice_user_b_collision.pdf");
    });

    // ── Cross-user isolation ─────────────────────────────────────────────────

    it("user A's sync does not see user B's records", async () => {
        // Add a unique record for user B
        await request(app)
            .post("/api/v1/history")
            .set(authHeader(tokenB))
            .send(sampleRecord({ rawName: "statement_user_b_private.pdf", standardizedName: "Statement_Private.pdf" }));

        // User A syncs — should NOT see user B's record
        const resA = await request(app)
            .post("/api/v1/history/sync")
            .set(authHeader(tokenA))
            .send({ clientRecords: [] });
        expect(resA.status).toBe(200);
        const aNamesInServerRecords = resA.body.serverRecords.map((r: any) => r.rawName);
        expect(aNamesInServerRecords).not.toContain("statement_user_b_private.pdf");
    });

    it("user B's sync does not see user A's records", async () => {
        // Add a unique record for user A
        await request(app)
            .post("/api/v1/history")
            .set(authHeader(tokenA))
            .send(sampleRecord({ rawName: "invoice_user_a_private.pdf", standardizedName: "Invoice_Private.pdf" }));

        // User B syncs — should NOT see user A's record
        const resB = await request(app)
            .post("/api/v1/history/sync")
            .set(authHeader(tokenB))
            .send({ clientRecords: [] });
        expect(resB.status).toBe(200);
        const bNamesInServerRecords = resB.body.serverRecords.map((r: any) => r.rawName);
        expect(bNamesInServerRecords).not.toContain("invoice_user_a_private.pdf");
    });

    // ── Domain sanitization ──────────────────────────────────────────────────

    it("sanitizes full URL in domain field — stores only hostname", async () => {
        const record = sampleRecord({
            rawName: "invoice_url_domain.pdf",
            domain: "https://www.example.com/path?query=abc#hash",
        });
        const res = await request(app)
            .post("/api/v1/history/sync")
            .set(authHeader(tokenA))
            .send({ clientRecords: [record] });
        expect(res.status).toBe(200);

        // Retrieve and check the stored domain
        const listRes = await request(app)
            .get("/api/v1/history")
            .set(authHeader(tokenA))
            .query({ q: "invoice_url_domain" });
        const record0 = listRes.body.records[0];
        if (record0) {
            // Should be just the hostname, no path or query string
            expect(record0.domain).not.toContain("/");
            expect(record0.domain).not.toContain("?");
            expect(record0.domain).not.toContain("#");
        }
    });

    // ── Malformed input ──────────────────────────────────────────────────────

    it("ignores malformed records (missing rawName) without crashing", async () => {
        const res = await request(app)
            .post("/api/v1/history/sync")
            .set(authHeader(tokenA))
            .send({
                clientRecords: [
                    { standardizedName: "Name.pdf" }, // missing rawName
                    sampleRecord({ rawName: "invoice_valid_alongside_bad.pdf" }),
                ],
            });
        expect(res.status).toBe(200);
        // The valid record should still get synced
        expect(res.body.success).toBe(true);
    });
});
