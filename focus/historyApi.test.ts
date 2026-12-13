/**
 * Phase 4, Task 4.3 — History API & Cross-User Isolation Tests
 */

import request from "supertest";
import app from "../src/index";
import { clearAuthAndHistory } from "../src/db";

describe("Phase 4, Task 4.3 — History API", () => {
    let tokenUserA: string;
    let userIdA: string;
    let tokenUserB: string;
    let userIdB: string;

    beforeEach(async () => {
        clearAuthAndHistory();

        // Register User A
        const resA = await request(app)
            .post("/api/v1/auth/register")
            .send({
                email: "usera@example.com",
                password: "Password123!",
                name: "User Alpha",
            });
        tokenUserA = resA.body.session.token;
        userIdA = resA.body.user.id;

        // Register User B
        const resB = await request(app)
            .post("/api/v1/auth/register")
            .send({
                email: "userb@example.com",
                password: "Password123!",
                name: "User Beta",
            });
        tokenUserB = resB.body.session.token;
        userIdB = resB.body.user.id;
    });

    describe("Access control & authentication guards", () => {
        test("rejects unauthenticated requests with 401", async () => {
            const getRes = await request(app).get("/api/v1/history");
            expect(getRes.status).toBe(401);
            expect(getRes.body.error.code).toBe("UNAUTHORIZED");

            const postRes = await request(app)
                .post("/api/v1/history")
                .send({ rawName: "file.pdf", standardizedName: "file.pdf" });
            expect(postRes.status).toBe(401);

            const deleteRes = await request(app).delete("/api/v1/history/any-id");
            expect(deleteRes.status).toBe(401);
        });
    });

    describe("POST /api/v1/history & Scoping Invariant", () => {
        test("creates history record scoped strictly to authenticated user", async () => {
            const res = await request(app)
                .post("/api/v1/history")
                .set("Authorization", `Bearer ${tokenUserA}`)
                .send({
                    rawName: "october_invoice.pdf",
                    standardizedName: "gogl_invc_octb_usen_2026_10_23.pdf",
                    domain: "https://google.com/export", // should be sanitized to google.com
                    mode: "suggest",
                    isCanonical: true,
                });

            expect(res.status).toBe(201);
            expect(res.body.success).toBe(true);
            expect(res.body.record).toBeDefined();
            expect(res.body.record.userId).toBe(userIdA);
            expect(res.body.record.rawName).toBe("october_invoice.pdf");
            expect(res.body.record.standardizedName).toBe("gogl_invc_octb_usen_2026_10_23.pdf");
            expect(res.body.record.domain).toBe("google.com"); // sanitized domain, no full URL
        });

        test("CRITICAL SECURITY: ignores any userId supplied in request body", async () => {
            // User A attempts to inject User B's userId in request body
            const res = await request(app)
                .post("/api/v1/history")
                .set("Authorization", `Bearer ${tokenUserA}`)
                .send({
                    userId: userIdB, // malicious injection attempt
                    user_id: userIdB,
                    rawName: "injected.pdf",
                    standardizedName: "injected_doc_usen_2026_11_23.pdf",
                });

            expect(res.status).toBe(201);
            // Record MUST be owned by User A, never User B!
            expect(res.body.record.userId).toBe(userIdA);
            expect(res.body.record.userId).not.toBe(userIdB);
        });

        test("validates required fields (rawName, standardizedName)", async () => {
            const resMissingRaw = await request(app)
                .post("/api/v1/history")
                .set("Authorization", `Bearer ${tokenUserA}`)
                .send({ standardizedName: "test.pdf" });
            expect(resMissingRaw.status).toBe(400);
            expect(resMissingRaw.body.error.code).toBe("MISSING_FIELD");

            const resMissingStd = await request(app)
                .post("/api/v1/history")
                .set("Authorization", `Bearer ${tokenUserA}`)
                .send({ rawName: "test.pdf" });
            expect(resMissingStd.status).toBe(400);
            expect(resMissingStd.body.error.code).toBe("MISSING_FIELD");
        });
    });

    describe("GET /api/v1/history & Pagination / Search", () => {
        beforeEach(async () => {
            // Seed User A with 5 records
            const items = [
                { rawName: "flight_ticket_paris.pdf", std: "flgt_tckt_pars_usen_2026_01_01.pdf", domain: "airfrance.com" },
                { rawName: "hotel_booking_lyon.pdf", std: "htel_bkng_lyon_usen_2026_01_02.pdf", domain: "booking.com" },
                { rawName: "metro_ticket_paris.pdf", std: "mtr_tckt_pars_usen_2026_01_03.pdf", domain: "ratp.fr" },
                { rawName: "bank_statement_q1.pdf", std: "bank_sttm_q1_usen_2026_01_04.pdf", domain: "chase.com" },
                { rawName: "bank_statement_q2.pdf", std: "bank_sttm_q2_usen_2026_01_05.pdf", domain: "chase.com" },
            ];

            for (const item of items) {
                await request(app)
                    .post("/api/v1/history")
                    .set("Authorization", `Bearer ${tokenUserA}`)
                    .send({
                        rawName: item.rawName,
                        standardizedName: item.std,
                        domain: item.domain,
                    });
            }

            // Seed User B with 1 record
            await request(app)
                .post("/api/v1/history")
                .set("Authorization", `Bearer ${tokenUserB}`)
                .send({
                    rawName: "user_b_private_notes.txt",
                    standardizedName: "priv_note_usen_2026_11_23.txt",
                    domain: "private.org",
                });
        });

        test("paginates history records correctly", async () => {
            // Page 1, limit 2
            const page1Res = await request(app)
                .get("/api/v1/history?page=1&limit=2")
                .set("Authorization", `Bearer ${tokenUserA}`);

            expect(page1Res.status).toBe(200);
            expect(page1Res.body.records.length).toBe(2);
            expect(page1Res.body.pagination).toEqual({
                page: 1,
                limit: 2,
                totalRecords: 5,
                totalPages: 3,
            });

            // Page 3, limit 2
            const page3Res = await request(app)
                .get("/api/v1/history?page=3&limit=2")
                .set("Authorization", `Bearer ${tokenUserA}`);

            expect(page3Res.status).toBe(200);
            expect(page3Res.body.records.length).toBe(1);
        });

        test("searches history by query string across rawName, standardizedName, and domain", async () => {
            const searchParis = await request(app)
                .get("/api/v1/history?q=paris")
                .set("Authorization", `Bearer ${tokenUserA}`);

            expect(searchParis.status).toBe(200);
            expect(searchParis.body.records.length).toBe(2);
            expect(searchParis.body.records.every((r: any) => r.rawName.includes("paris"))).toBe(true);

            const searchChase = await request(app)
                .get("/api/v1/history?q=chase.com")
                .set("Authorization", `Bearer ${tokenUserA}`);

            expect(searchChase.status).toBe(200);
            expect(searchChase.body.records.length).toBe(2);
        });

        test("CROSS-USER ISOLATION: User B only sees User B records, never User A records", async () => {
            const resB = await request(app)
                .get("/api/v1/history")
                .set("Authorization", `Bearer ${tokenUserB}`);

            expect(resB.status).toBe(200);
            expect(resB.body.pagination.totalRecords).toBe(1);
            expect(resB.body.records[0].rawName).toBe("user_b_private_notes.txt");
            expect(resB.body.records.some((r: any) => r.userId === userIdA)).toBe(false);
        });
    });

    describe("DELETE /api/v1/history/:id & Cross-User Deletion Guard", () => {
        let recordIdA: string;

        beforeEach(async () => {
            const createRes = await request(app)
                .post("/api/v1/history")
                .set("Authorization", `Bearer ${tokenUserA}`)
                .send({
                    rawName: "delete_target.pdf",
                    standardizedName: "delt_trgt_usen_2026_11_23.pdf",
                });
            recordIdA = createRes.body.record.id;
        });

        test("CROSS-USER ISOLATION: User B cannot delete User A's record (returns 404)", async () => {
            const maliciousDelete = await request(app)
                .delete(`/api/v1/history/${recordIdA}`)
                .set("Authorization", `Bearer ${tokenUserB}`);

            expect(maliciousDelete.status).toBe(404);
            expect(maliciousDelete.body.error.code).toBe("RECORD_NOT_FOUND");

            // Verify record still exists for User A
            const listRes = await request(app)
                .get("/api/v1/history")
                .set("Authorization", `Bearer ${tokenUserA}`);
            expect(listRes.body.records.some((r: any) => r.id === recordIdA)).toBe(true);
        });

        test("owner can successfully delete own record", async () => {
            const deleteRes = await request(app)
                .delete(`/api/v1/history/${recordIdA}`)
                .set("Authorization", `Bearer ${tokenUserA}`);

            expect(deleteRes.status).toBe(200);
            expect(deleteRes.body.success).toBe(true);

            // Record is now gone
            const listRes = await request(app)
                .get("/api/v1/history")
                .set("Authorization", `Bearer ${tokenUserA}`);
            expect(listRes.body.records.some((r: any) => r.id === recordIdA)).toBe(false);
        });
    });
});
