import request from "supertest";
import app from "../src/index";
import * as db from "../src/db";
import { clearPlates, getPlate } from "../src/db";

describe("PR #3: API Validation and Error Handling", () => {
    beforeEach(() => {
        clearPlates();
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    test("sets secure HTTP headers via Helmet", async () => {
        const res = await request(app)
            .get("/health");

        expect(res.status).toBe(200);
        expect(res.headers["x-frame-options"]).toBe("SAMEORIGIN");
        expect(res.headers["x-content-type-options"]).toBe("nosniff");
        expect(res.headers["x-dns-prefetch-control"]).toBe("off");
    });

    test("allows configured local origins but blocks arbitrary origins", async () => {
        const allowed = await request(app)
            .get("/health")
            .set("Origin", "http://localhost:5173");

        expect(allowed.status).toBe(200);
        expect(allowed.headers["access-control-allow-origin"]).toBe("http://localhost:5173");

        const blocked = await request(app)
            .get("/health")
            .set("Origin", "https://evil.example");

        expect(blocked.status).toBe(200);
        expect(blocked.headers["access-control-allow-origin"]).toBeUndefined();
    });

    test("returns 429 when API rate limit is exceeded", async () => {
        const endpoint = "/api/v1/plate";
        const original = process.env.OPENPLATE_RATE_LIMIT_MAX;
        process.env.OPENPLATE_RATE_LIMIT_MAX = "1";

        try {
            await request(app)
                .post(endpoint)
                .send({ fileName: "one.pdf" });

            const res = await request(app)
                .post(endpoint)
                .send({ fileName: "two.pdf" });

            expect(res.status).toBe(429);
            expect(res.body).toEqual({
                error: {
                    code: "RATE_LIMIT_EXCEEDED",
                    message: "Too many requests",
                }
            });
        } finally {
            if (original === undefined) {
                delete process.env.OPENPLATE_RATE_LIMIT_MAX;
            } else {
                process.env.OPENPLATE_RATE_LIMIT_MAX = original;
            }
        }
    });

    test("redacts sensitive values from server-side logs", async () => {
        const consoleSpy = jest.spyOn(console, "error").mockImplementation(() => {});

        const res = await request(app)
            .post("/api/v1/plate")
            .send({
                fileName: "google chrome passwords.csv",
                password: "super-secret"
            });

        expect(res.status).toBe(201);
        expect(consoleSpy).not.toHaveBeenCalled();

        jest.spyOn(db, "savePlate").mockImplementationOnce(() => {
            throw new Error("SQLite disk I/O error");
        });

        const failure = await request(app)
            .post("/api/v1/plate")
            .send({
                fileName: "train_ticket.pdf",
                password: "super-secret"
            });

        expect(failure.status).toBe(500);
        expect(failure.body).toEqual({
            error: {
                code: "INTERNAL_SERVER_ERROR",
                message: "Internal server error",
            }
        });

        expect(consoleSpy).toHaveBeenCalled();
        const logged = JSON.stringify(consoleSpy.mock.calls[0]?.[1] ?? {});
        expect(logged).not.toContain("super-secret");
        expect(logged).not.toContain("google chrome passwords.csv");
        expect(logged).not.toContain("SQLite disk I/O error");
    });

    // =========================================================================
    // 1. POST /api/v1/plate Request Body Validation
    // =========================================================================
    describe("POST /api/v1/plate - Request Body Validation", () => {
        test("returns 400 when request body is completely empty / missing", async () => {
            const res = await request(app)
                .post("/api/v1/plate")
                .set("Content-Type", "application/json")
                .send();

            expect(res.status).toBe(400);
            expect(res.body).toEqual({
                error: {
                    code: "MISSING_FIELD",
                    message: "fileName is required",
                }
            });
        });

        test("returns 400 when request body is an array instead of an object", async () => {
            const res = await request(app)
                .post("/api/v1/plate")
                .send([{ fileName: "valid_name.pdf" }]);

            expect(res.status).toBe(400);
            expect(res.body).toEqual({
                error: {
                    code: "MISSING_FIELD",
                    message: "fileName is required",
                }
            });
        });

        test("returns 400 when fileName property is omitted", async () => {
            const res = await request(app)
                .post("/api/v1/plate")
                .send({ otherField: "test.pdf" });

            expect(res.status).toBe(400);
            expect(res.body).toEqual({
                error: {
                    code: "MISSING_FIELD",
                    message: "fileName is required",
                }
            });
        });

        test("returns 400 when fileName is an empty string", async () => {
            const res = await request(app)
                .post("/api/v1/plate")
                .send({ fileName: "" });

            expect(res.status).toBe(400);
            expect(res.body).toEqual({
                error: {
                    code: "MISSING_FIELD",
                    message: "fileName is required",
                }
            });
        });

        test.each([
            ["spaces", "   "],
            ["tabs and newlines", "\t\n  \r\n"],
        ])("returns 400 when fileName contains only whitespace (%s)", async (_, whitespace) => {
            const res = await request(app)
                .post("/api/v1/plate")
                .send({ fileName: whitespace });

            expect(res.status).toBe(400);
            expect(res.body).toEqual({
                error: {
                    code: "MISSING_FIELD",
                    message: "fileName is required",
                }
            });
        });

        test.each([
            ["number", 42],
            ["boolean", true],
            ["boolean false", false],
            ["null", null],
            ["array", ["test.pdf"]],
            ["object", { name: "test.pdf" }],
        ])("returns 400 when fileName is of type %s", async (_, invalidValue) => {
            const res = await request(app)
                .post("/api/v1/plate")
                .send({ fileName: invalidValue });

            expect(res.status).toBe(400);
            expect(res.body).toEqual({
                error: {
                    code: "INVALID_FIELD_TYPE",
                    message: "fileName must be a string",
                }
            });
        });

        test("returns 400 when malformed JSON payload is sent", async () => {
            const res = await request(app)
                .post("/api/v1/plate")
                .set("Content-Type", "application/json")
                .send('{"fileName": "unfinished_json...');

            expect(res.status).toBe(400);
            expect(res.body).toEqual({
                error: {
                    code: "INVALID_JSON",
                    message: "Invalid JSON payload",
                }
            });
        });

        test("returns 413 when request payload exceeds the size limit", async () => {
            const oversized = "x".repeat(2 * 1024 * 1024);
            const res = await request(app)
                .post("/api/v1/plate")
                .set("Content-Type", "application/json")
                .send({ fileName: oversized });

            expect(res.status).toBe(413);
            expect(res.body).toEqual({
                error: {
                    code: "PAYLOAD_TOO_LARGE",
                    message: "Request payload too large",
                }
            });
        });

        test.each([
            ["empty string", ""],
            ["whitespace only", "   "],
            ["tabs and newlines", "\t\n  \r\n"],
            ["trailing dot", "notes."],
            ["trailing space", "notes.txt "],
            ["leading space", " notes.txt"],
            ["path separator slash", "folder/notes.txt"],
            ["path separator backslash", "folder\\notes.txt"],
            ["control character", "bad\u0000name.txt"],
            ["reserved name", "CON.txt"],
            ["reserved name lpt", "LPT1.csv"],
            ["invalid symbol", "bad:name.txt"],
            ["wildcard symbol", "bad*name.txt"],
        ])("returns 400 for invalid filename input: %s", async (_label, invalidValue) => {
            const res = await request(app)
                .post("/api/v1/plate")
                .send({ fileName: invalidValue });

            expect(res.status).toBe(400);
            expect(res.body).toEqual({
                error: {
                    code: invalidValue.trim().length === 0 ? "MISSING_FIELD" : "INVALID_FILE_NAME",
                    message: invalidValue.trim().length === 0 ? "fileName is required" : "fileName is invalid",
                }
            });
        });

        test("preserves valid canonical output and never adds dapa_ prefix", async () => {
            jest.useFakeTimers();
            jest.setSystemTime(new Date(2026, 9, 23));

            try {
                const res = await request(app)
                    .post("/api/v1/plate")
                    .send({ fileName: "google chrome passwords.csv" });

                expect(res.status).toBe(201);
                expect(res.body.generatedName).toBe("document_google_chrome_passwords_ENG_2026_10_23.csv");
                expect(res.body.generatedName.startsWith("dapa_")).toBe(false);
            } finally {
                jest.useRealTimers();
            }
        });
    });

    // =========================================================================
    // 2. GET /api/v1/plate/:id UUID Validation & Retrieval
    // =========================================================================
    describe("GET /api/v1/plate/:id - UUID Validation", () => {
        test("returns 200 for an existing record with a valid UUID", async () => {
            const postRes = await request(app)
                .post("/api/v1/plate")
                .send({ fileName: "flight_ticket.pdf" });

            expect(postRes.status).toBe(201);
            const { id, generatedName } = postRes.body;

            const getRes = await request(app).get(`/api/v1/plate/${id}`);
            expect(getRes.status).toBe(200);
            expect(getRes.body.id).toBe(id);
            expect(getRes.body.rawName).toBe("flight_ticket.pdf");
            expect(getRes.body.generatedName).toBe(generatedName);
            expect(getRes.body).toHaveProperty("createdAt");
        });

        test("returns 404 for a syntactically valid UUID that does not exist", async () => {
            const validNonExistentUuids = [
                "00000000-0000-0000-0000-000000000000",
                "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d",
                "ffffffff-ffff-ffff-ffff-ffffffffffff",
            ];

            for (const nonExistentUuid of validNonExistentUuids) {
                const res = await request(app).get(`/api/v1/plate/${nonExistentUuid}`);
                expect(res.status).toBe(404);
                expect(res.body).toEqual({
                    error: {
                        code: "PLATE_NOT_FOUND",
                        message: "Plate not found",
                    }
                });
            }
        });

        test.each([
            ["arbitrary non-uuid string", "arbitrary-missing-id"],
            ["numeric string", "12345"],
            ["truncated uuid", "550e8400-e29b-41d4-a716"],
            ["uuid with extra trailing chars", "550e8400-e29b-41d4-a716-446655440000-extra"],
            ["uuid with invalid non-hex characters", "550e8400-e29b-41d4-a716-44665544000z"],
            ["path traversal sequence", "../../etc/passwd"],
            ["special characters", "!@#$%^&*()"],
        ])("returns 400 for invalid UUID format: %s (%s)", async (_, invalidId) => {
            const res = await request(app).get(`/api/v1/plate/${encodeURIComponent(invalidId)}`);
            expect(res.status).toBe(400);
            expect(res.body).toEqual({
                error: {
                    code: "INVALID_PLATE_ID",
                    message: "Invalid plate id",
                }
            });
        });
    });

    // =========================================================================
    // 3. Error Handling & 500 Server Errors
    // =========================================================================
    describe("Consistent Error Handling and 500 Responses", () => {
        test("returns 500 with consistent JSON error and no stack trace when POST database operation fails", async () => {
            jest.spyOn(db, "savePlate").mockImplementationOnce(() => {
                throw new Error("SQLite disk I/O error");
            });

            const consoleSpy = jest.spyOn(console, "error").mockImplementation(() => {});

            const res = await request(app)
                .post("/api/v1/plate")
                .send({ fileName: "train_ticket.pdf" });

            expect(res.status).toBe(500);
            expect(res.body).toEqual({
                error: {
                    code: "INTERNAL_SERVER_ERROR",
                    message: "Internal server error",
                }
            });
            expect(res.body).not.toHaveProperty("stack");
            expect(JSON.stringify(res.body)).not.toContain("SQLite disk I/O error");

            expect(consoleSpy).toHaveBeenCalled();
        });

        test("returns 500 with consistent JSON error and no stack trace when GET database lookup fails", async () => {
            jest.spyOn(db, "getPlate").mockImplementationOnce(() => {
                throw new Error("Database connection lost");
            });

            const consoleSpy = jest.spyOn(console, "error").mockImplementation(() => {});

            const validUuid = "550e8400-e29b-41d4-a716-446655440000";
            const res = await request(app).get(`/api/v1/plate/${validUuid}`);

            expect(res.status).toBe(500);
            expect(res.body).toEqual({
                error: {
                    code: "INTERNAL_SERVER_ERROR",
                    message: "Internal server error",
                }
            });
            expect(res.body).not.toHaveProperty("stack");
            expect(JSON.stringify(res.body)).not.toContain("Database connection lost");

            expect(consoleSpy).toHaveBeenCalled();
        });
    });
});
