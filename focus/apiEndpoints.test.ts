import request from "supertest";
import app from "../src/index";
import swaggerSpec from "../src/swagger";
import { clearPlates } from "../src/db";
import { SPEC_VERSION } from "../src/engine";

describe("Phase 1 Tasks 1.9 - 1.11: API Versioning, Decode & Validate Endpoints, OpenAPI Docs", () => {
    beforeEach(() => {
        clearPlates();
    });

    describe("Task 1.9: API Versioning", () => {
        test("POST /api/v1/plate includes specVersion in 201 response while preserving id and generatedName", async () => {
            const res = await request(app)
                .post("/api/v1/plate")
                .send({ fileName: "google chrome passwords.csv" });

            expect(res.status).toBe(201);
            expect(res.body).toHaveProperty("id");
            expect(res.body).toHaveProperty("generatedName");
            expect(res.body).toHaveProperty("specVersion", SPEC_VERSION);
            expect(res.body.generatedName).toContain("document_google_chrome_passwords_ENG");
        });
    });

    describe("Task 1.10: Decode and Validate Endpoints", () => {
        describe("POST /api/v1/plate/decode", () => {
            test("success: decodes a valid standardized OpenPlate filename", async () => {
                const res = await request(app)
                    .post("/api/v1/plate/decode")
                    .send({ fileName: "ticket_train_ENG_2026_11_24.pdf" });

                expect(res.status).toBe(200);
                expect(res.body.specVersion).toBe(SPEC_VERSION);
                expect(res.body.decoded).toEqual({
                    category: "ticket",
                    title: "train",
                    description: "train",
                    descriptionTokens: ["train"],
                    place: "ticket",
                    persona: "train",
                    extras: [],
                    language: "ENG",
                    date: {
                        raw: "2026_11_24",
                        year: 2026,
                        month: 11,
                        day: 24
                    },
                    extension: "pdf"
                });
            });

            test("error: returns 400 when fileName is invalid or non-conforming", async () => {
                const res = await request(app)
                    .post("/api/v1/plate/decode")
                    .send({ fileName: "random_nonconforming_file.txt" });

                expect(res.status).toBe(400);
                expect(res.body).toEqual({
                    error: {
                        code: "INVALID_PLATE_NAME",
                        message: "Filename is not a valid OpenPlate name"
                    }
                });
            });

            test("error: returns 400 when fileName is missing or empty", async () => {
                const missingRes = await request(app)
                    .post("/api/v1/plate/decode")
                    .send({});
                expect(missingRes.status).toBe(400);
                expect(missingRes.body.error.code).toBe("MISSING_FIELD");

                const emptyRes = await request(app)
                    .post("/api/v1/plate/decode")
                    .send({ fileName: "   " });
                expect(emptyRes.status).toBe(400);
                expect(emptyRes.body.error.code).toBe("MISSING_FIELD");
            });
        });

        describe("POST /api/v1/plate/validate", () => {
            test("success: validates a valid standardized filename", async () => {
                const res = await request(app)
                    .post("/api/v1/plate/validate")
                    .send({ fileName: "train_ticket_usen_2026_11_24.pdf" });

                expect(res.status).toBe(200);
                expect(res.body.specVersion).toBe(SPEC_VERSION);
                expect(res.body.isValid).toBe(true);
                expect(res.body.errors).toEqual([]);
                expect(res.body.decoded).toBeDefined();
                expect(res.body.decoded.description).toBe("train_ticket");
            });

            test("success: detects invalid calendar date and returns detailed errors", async () => {
                const res = await request(app)
                    .post("/api/v1/plate/validate")
                    .send({ fileName: "train_ticket_usen_2026_02_30.csv" });

                expect(res.status).toBe(200);
                expect(res.body.specVersion).toBe(SPEC_VERSION);
                expect(res.body.isValid).toBe(false);
                expect(res.body.errors.length).toBeGreaterThan(0);
                expect(res.body.errors.some((e: string) => e.includes("has only 28 days"))).toBe(true);
            });

            test("error: returns 400 when fileName field is missing", async () => {
                const res = await request(app)
                    .post("/api/v1/plate/validate")
                    .send({});

                expect(res.status).toBe(400);
                expect(res.body.error.code).toBe("MISSING_FIELD");
            });
        });
    });

    describe("Task 1.11: OpenAPI Documentation and /docs", () => {
        test("OpenAPI spec defines all endpoints: generate, get, decode, validate", () => {
            const spec = swaggerSpec as { paths?: Record<string, any> };
            expect(spec.paths).toBeDefined();
            const paths = spec.paths!;
            expect(paths["/api/v1/plate"]).toBeDefined();
            expect(paths["/api/v1/plate"].post).toBeDefined();

            expect(paths["/api/v1/plate/{id}"]).toBeDefined();
            expect(paths["/api/v1/plate/{id}"].get).toBeDefined();

            expect(paths["/api/v1/plate/decode"]).toBeDefined();
            expect(paths["/api/v1/plate/decode"].post).toBeDefined();

            expect(paths["/api/v1/plate/validate"]).toBeDefined();
            expect(paths["/api/v1/plate/validate"].post).toBeDefined();
        });

        test("GET /docs serves Swagger UI documentation HTML", async () => {
            const res = await request(app)
                .get("/docs/");

            expect(res.status).toBe(200);
            expect(res.headers["content-type"]).toContain("text/html");
            expect(res.text).toContain("Swagger UI");
        });
    });
});
