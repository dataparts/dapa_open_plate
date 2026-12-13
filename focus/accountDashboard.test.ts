/**
 * OpenPlate Account Dashboard Tests (Phase 4, Task 4.6)
 *
 * Tests:
 * - GET  /api/v1/history/export?format=json  — JSON export
 * - GET  /api/v1/history/export?format=csv   — CSV export
 * - DELETE /api/v1/history                   — Clear all history (scoped to auth user)
 * - DELETE /api/v1/auth/account              — Account deletion (cascades all data)
 * - GET  /api/v1/auth/me                     — Profile retrieval
 * - PATCH /api/v1/auth/settings              — Profile/preference update
 *
 * Security invariants:
 * - Signed-out users receive 401 on all dashboard endpoints.
 * - DELETE /api/v1/history only deletes the authenticated user's records.
 * - DELETE /api/v1/auth/account cascades sessions, history, settings.
 */

import request from "supertest";
import app from "../src";
import { db } from "../src/db";

// ─── Helpers ────────────────────────────────────────────────────────────────

function uniqueEmail(prefix = "dashboard"): string {
    return `${prefix}+${Date.now()}+${Math.random().toString(36).slice(2)}@example.com`;
}

async function registerAndLogin(
    email: string,
    password = "DashPass1!"
): Promise<{ token: string; userId: string }> {
    await request(app)
        .post("/api/v1/auth/register")
        .send({ email, password, name: "Dashboard Tester" });
    const res = await request(app).post("/api/v1/auth/login").send({ email, password });
    return { token: res.body.session.token as string, userId: res.body.user.id as string };
}

function authHeader(token: string) {
    return { Authorization: `Bearer ${token}` };
}

async function addHistory(token: string, rawName: string, standardizedName: string) {
    return request(app)
        .post("/api/v1/history")
        .set(authHeader(token))
        .send({ rawName, standardizedName, domain: "example.com", mode: "SUGGEST" });
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe("Account Dashboard — Task 4.6", () => {

    // ── Authentication guard ─────────────────────────────────────────────────

    describe("Authentication guard", () => {
        it("GET /api/v1/history/export returns 401 without token", async () => {
            const res = await request(app).get("/api/v1/history/export");
            expect(res.status).toBe(401);
        });

        it("DELETE /api/v1/history returns 401 without token", async () => {
            const res = await request(app).delete("/api/v1/history");
            expect(res.status).toBe(401);
        });

        it("DELETE /api/v1/auth/account returns 401 without token", async () => {
            const res = await request(app).delete("/api/v1/auth/account");
            expect(res.status).toBe(401);
        });

        it("GET /api/v1/auth/me returns 401 without token", async () => {
            const res = await request(app).get("/api/v1/auth/me");
            expect(res.status).toBe(401);
        });

        it("PATCH /api/v1/auth/settings returns 401 without token", async () => {
            const res = await request(app).patch("/api/v1/auth/settings").send({ name: "New" });
            expect(res.status).toBe(401);
        });
    });

    // ── Profile / Settings ───────────────────────────────────────────────────

    describe("Profile and settings", () => {
        let token: string;

        beforeAll(async () => {
            ({ token } = await registerAndLogin(uniqueEmail("profile")));
        });

        it("GET /api/v1/auth/me returns user profile", async () => {
            const res = await request(app).get("/api/v1/auth/me").set(authHeader(token));
            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.user).toBeDefined();
            expect(res.body.user.email).toContain("profile");
        });

        it("PATCH /api/v1/auth/settings updates user display name", async () => {
            const res = await request(app)
                .patch("/api/v1/auth/settings")
                .set(authHeader(token))
                .send({ name: "Updated Name" });
            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.user.name).toBe("Updated Name");
        });
    });

    // ── JSON Export ──────────────────────────────────────────────────────────

    describe("GET /api/v1/history/export?format=json", () => {
        let token: string;

        beforeAll(async () => {
            ({ token } = await registerAndLogin(uniqueEmail("export-json")));
            await addHistory(token, "invoice_export_1.pdf", "Invoice_Export_1.pdf");
            await addHistory(token, "invoice_export_2.pdf", "Invoice_Export_2.pdf");
        });

        it("returns JSON with correct content-type", async () => {
            const res = await request(app)
                .get("/api/v1/history/export")
                .set(authHeader(token))
                .query({ format: "json" });
            expect(res.status).toBe(200);
            expect(res.headers["content-type"]).toContain("application/json");
        });

        it("includes userId, exportedAt, and records array", async () => {
            const res = await request(app)
                .get("/api/v1/history/export")
                .set(authHeader(token))
                .query({ format: "json" });
            expect(res.body.userId).toBeTruthy();
            expect(res.body.exportedAt).toBeTruthy();
            expect(Array.isArray(res.body.records)).toBe(true);
            expect(res.body.totalRecords).toBeGreaterThanOrEqual(2);
        });

        it("only includes the authenticated user's records in export", async () => {
            // Create a second user with a distinct record
            const { token: tokenOther } = await registerAndLogin(uniqueEmail("export-other"));
            await addHistory(tokenOther, "invoice_other_user.pdf", "Invoice_Other.pdf");

            const res = await request(app)
                .get("/api/v1/history/export")
                .set(authHeader(token))
                .query({ format: "json" });

            const names = res.body.records.map((r: any) => r.rawName);
            expect(names).not.toContain("invoice_other_user.pdf");
        });

        it("defaults to JSON export when format is not specified", async () => {
            const res = await request(app)
                .get("/api/v1/history/export")
                .set(authHeader(token));
            expect(res.status).toBe(200);
            expect(res.headers["content-type"]).toContain("application/json");
        });
    });

    // ── CSV Export ───────────────────────────────────────────────────────────

    describe("GET /api/v1/history/export?format=csv", () => {
        let token: string;

        beforeAll(async () => {
            ({ token } = await registerAndLogin(uniqueEmail("export-csv")));
            await addHistory(token, "ticket_csv_test.pdf", "Ticket_CSV_Test.pdf");
        });

        it("returns CSV with correct content-type", async () => {
            const res = await request(app)
                .get("/api/v1/history/export")
                .set(authHeader(token))
                .query({ format: "csv" });
            expect(res.status).toBe(200);
            expect(res.headers["content-type"]).toContain("text/csv");
        });

        it("CSV response contains header row and at least one data row", async () => {
            const res = await request(app)
                .get("/api/v1/history/export")
                .set(authHeader(token))
                .query({ format: "csv" });
            const lines = (res.text as string).split("\n").filter(Boolean);
            expect(lines.length).toBeGreaterThanOrEqual(2); // header + ≥1 data row
            expect(lines[0]).toContain("rawName");
            expect(lines[0]).toContain("standardizedName");
        });

        it("CSV includes the attachment content-disposition header", async () => {
            const res = await request(app)
                .get("/api/v1/history/export")
                .set(authHeader(token))
                .query({ format: "csv" });
            expect(res.headers["content-disposition"]).toContain("attachment");
            expect(res.headers["content-disposition"]).toContain(".csv");
        });
    });

    // ── Clear All History ────────────────────────────────────────────────────

    describe("DELETE /api/v1/history — clear all", () => {
        let tokenClear: string;
        let tokenOther: string;

        beforeAll(async () => {
            ({ token: tokenClear } = await registerAndLogin(uniqueEmail("clear")));
            ({ token: tokenOther } = await registerAndLogin(uniqueEmail("clear-other")));

            // Add records for both users
            await addHistory(tokenClear, "invoice_to_clear.pdf", "Invoice_Clear.pdf");
            await addHistory(tokenOther, "invoice_other_keep.pdf", "Invoice_Other_Keep.pdf");
        });

        it("deletes all records for the authenticated user", async () => {
            const res = await request(app)
                .delete("/api/v1/history")
                .set(authHeader(tokenClear));
            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(typeof res.body.deletedCount).toBe("number");
            expect(res.body.deletedCount).toBeGreaterThanOrEqual(1);
        });

        it("authenticated user now has zero history records", async () => {
            const res = await request(app)
                .get("/api/v1/history")
                .set(authHeader(tokenClear));
            expect(res.status).toBe(200);
            expect(res.body.records.length).toBe(0);
            expect(res.body.pagination.totalRecords).toBe(0);
        });

        it("does NOT delete records belonging to other users", async () => {
            const res = await request(app)
                .get("/api/v1/history")
                .set(authHeader(tokenOther));
            expect(res.status).toBe(200);
            const names = res.body.records.map((r: any) => r.rawName);
            expect(names).toContain("invoice_other_keep.pdf");
        });
    });

    // ── Account Deletion ─────────────────────────────────────────────────────

    describe("DELETE /api/v1/auth/account — permanent deletion", () => {
        let deleteToken: string;
        let deleteUserId: string;
        let deleteEmail: string;

        beforeAll(async () => {
            deleteEmail = uniqueEmail("delete-acct");
            ({ token: deleteToken, userId: deleteUserId } = await registerAndLogin(deleteEmail));

            // Add history records so we can verify they are cascaded
            await addHistory(deleteToken, "invoice_before_delete.pdf", "Invoice_Delete.pdf");
        });

        it("returns 200 and success on account deletion", async () => {
            const res = await request(app)
                .delete("/api/v1/auth/account")
                .set(authHeader(deleteToken));
            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
        });

        it("the deleted session token is immediately invalid (401 on next request)", async () => {
            const res = await request(app)
                .get("/api/v1/auth/me")
                .set(authHeader(deleteToken));
            expect(res.status).toBe(401);
        });

        it("history records for the deleted user are removed from the database", () => {
            const rows = db
                .prepare("SELECT COUNT(*) as cnt FROM history_records WHERE user_id = ?")
                .get(deleteUserId) as { cnt: number };
            expect(rows.cnt).toBe(0);
        });

        it("user row is removed from the database", () => {
            const row = db
                .prepare("SELECT id FROM users WHERE id = ?")
                .get(deleteUserId);
            expect(row).toBeUndefined();
        });
    });
});
