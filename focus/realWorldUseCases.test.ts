import request from "supertest";
import app from "../src/index";
import { parseFileName, ParsedFileName } from "../src/nameParser";
import {
    createPlate,
    generateDateCode,
    generatePlateName,
} from "../src/plateService";
import { getPlate, clearPlates } from "../src/db";

/**
 * Helper to validate structural invariants of an Open Plate generated filename (Spec 3.0):
 * <category>_<full_word_title>[_<creator>]_<LANG>_<YYYY_MM_DD>.<extension>
 */
function validatePlateNameStructure(
    generatedName: string,
    expectedExtension: string
): void {
    expect(typeof generatedName).toBe("string");
    expect(generatedName.length).toBeGreaterThan(0);

    // No whitespace anywhere in the filename
    expect(generatedName).not.toMatch(/\s/);

    // No consecutive underscores (invalid empty segments)
    expect(generatedName).not.toContain("__");

    // No dapa prefix
    expect(generatedName.startsWith("dapa_")).toBe(false);

    // Exactly one dot separating base name and extension
    const dotIndex = generatedName.lastIndexOf(".");
    expect(dotIndex).toBeGreaterThan(0);

    const baseName = generatedName.substring(0, dotIndex);
    const extension = generatedName.substring(dotIndex + 1);

    expect(extension.toLowerCase()).toBe(expectedExtension.toLowerCase());

    const segments = baseName.split("_");
    // Must contain at least: category + word + language + 3 date segments = 6
    expect(segments.length).toBeGreaterThanOrEqual(5);

    // Language code (ENG, TAM, KOR, UND etc.) precedes the date field
    const langSegment = segments[segments.length - 4];
    expect(langSegment).toMatch(/^[A-Z]{3}$/);

    // Final three segments are the date field: YYYY_MM_DD
    const year = segments[segments.length - 3];
    const month = segments[segments.length - 2];
    const day = segments[segments.length - 1];

    expect(year).toMatch(/^\d{4}$/);
    expect(month).toMatch(/^(0[1-9]|1[0-2])$/);
    expect(day).toMatch(/^(0[1-9]|[12]\d|3[01])$/);
}

// Canonical date used for deterministic filename matching
const FIXED_DATE = new Date(2026, 7, 11); // August 11, 2026 -> date code "2026_08_11"

describe("Real-World Use-Case Tests for Open Plate (Spec 3.0 Full-Word Rules)", () => {

    beforeEach(() => {
        clearPlates();
        delete process.env.PLATFORM;
    });

    afterEach(() => {
        delete process.env.PLATFORM;
    });

    // =========================================================================
    // 1. Train Ticket Use Cases
    // =========================================================================
    describe("Train Ticket Use Cases", () => {

        const trainTestCases = [
            {
                input: "chennai_to_bangalore_train_ticket.pdf",
                expectedDeterministicPlate: "ticket_chennai_bangalore_train_ENG_2026_08_11.pdf",
                expectedExtension: "pdf",
            },
            {
                input: "train_ticket_2026.png",
                expectedDeterministicPlate: "ticket_train_2026_ENG_2026_08_11.png",
                expectedExtension: "png",
            },
            {
                input: "train_ticket.pdf",
                expectedDeterministicPlate: "ticket_train_ENG_2026_08_11.pdf",
                expectedExtension: "pdf",
            },
            {
                input: "railway_booking_confirmation.jpg",
                expectedDeterministicPlate: "image_railway_booking_confirmation_ENG_2026_08_11.jpg",
                expectedExtension: "jpg",
            },
        ];

        test.each(trainTestCases)(
            "generates standardized Spec 3.0 plate name with deterministic date for: $input",
            ({ input, expectedDeterministicPlate, expectedExtension }) => {
                const parsed = parseFileName(input);
                const generated = generatePlateName(parsed, FIXED_DATE);
                expect(generated).toBe(expectedDeterministicPlate);
                validatePlateNameStructure(generated, expectedExtension);
            }
        );

        test.each(trainTestCases)(
            "processes, creates via API, and retrieves from SQLite for: $input",
            async ({ input, expectedExtension }) => {
                const postRes = await request(app)
                    .post("/api/v1/plate")
                    .send({ fileName: input });

                expect(postRes.status).toBe(201);
                expect(postRes.body).toHaveProperty("id");
                expect(postRes.body).toHaveProperty("generatedName");

                const { id, generatedName } = postRes.body;
                expect(typeof id).toBe("string");
                expect(id).toMatch(
                    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
                );

                validatePlateNameStructure(generatedName, expectedExtension);

                // Retrieve through GET endpoint
                const getRes = await request(app).get(`/api/v1/plate/${id}`);
                expect(getRes.status).toBe(200);
                expect(getRes.body.id).toBe(id);
                expect(getRes.body.rawName).toBe(input);
                expect(getRes.body.generatedName).toBe(generatedName);
                expect(getRes.body).toHaveProperty("createdAt");

                // Direct SQLite validation
                const stored = getPlate(id);
                expect(stored).toBeDefined();
                expect(stored?.id).toBe(id);
                expect(stored?.rawName).toBe(input);
                expect(stored?.generatedName).toBe(generatedName);
                expect(stored?.createdAt).toBe(getRes.body.createdAt);
            }
        );

    });

    // =========================================================================
    // 2. Bus Ticket Use Cases
    // =========================================================================
    describe("Bus Ticket Use Cases", () => {

        const busTestCases = [
            {
                input: "redbus_booking_ticket.pdf",
                expectedDeterministicPlate: "ticket_redbus_booking_ENG_2026_08_11.pdf",
                expectedExtension: "pdf",
            },
            {
                input: "chennai_bus_ticket.png",
                expectedDeterministicPlate: "ticket_chennai_bus_ENG_2026_08_11.png",
                expectedExtension: "png",
            },
            {
                input: "bus_ticket.pdf",
                expectedDeterministicPlate: "ticket_bus_ENG_2026_08_11.pdf",
                expectedExtension: "pdf",
            },
            {
                input: "intercity_bus_booking.jpg",
                expectedDeterministicPlate: "ticket_intercity_booking_ENG_2026_08_11.jpg",
                expectedExtension: "jpg",
            },
        ];

        test.each(busTestCases)(
            "generates standardized Spec 3.0 plate name with deterministic date for: $input",
            ({ input, expectedDeterministicPlate, expectedExtension }) => {
                const parsed = parseFileName(input);
                const generated = generatePlateName(parsed, FIXED_DATE);
                expect(generated).toBe(expectedDeterministicPlate);
                validatePlateNameStructure(generated, expectedExtension);
            }
        );

        test.each(busTestCases)(
            "processes, creates via API, and retrieves from SQLite for: $input",
            async ({ input, expectedExtension }) => {
                const postRes = await request(app)
                    .post("/api/v1/plate")
                    .send({ fileName: input });

                expect(postRes.status).toBe(201);
                const { id, generatedName } = postRes.body;

                validatePlateNameStructure(generatedName, expectedExtension);

                const getRes = await request(app).get(`/api/v1/plate/${id}`);
                expect(getRes.status).toBe(200);
                expect(getRes.body.id).toBe(id);
                expect(getRes.body.rawName).toBe(input);
                expect(getRes.body.generatedName).toBe(generatedName);

                const stored = getPlate(id);
                expect(stored).toBeDefined();
                expect(stored?.id).toBe(id);
                expect(stored?.rawName).toBe(input);
                expect(stored?.generatedName).toBe(generatedName);
                expect(stored?.createdAt).toBe(getRes.body.createdAt);
            }
        );

    });

    // =========================================================================
    // 3. Flight Ticket Use Cases
    // =========================================================================
    describe("Flight Ticket Use Cases", () => {

        const flightTestCases = [
            {
                input: "indigo_flight_ticket.pdf",
                expectedDeterministicPlate: "ticket_indigo_flight_ENG_2026_08_11.pdf",
                expectedExtension: "pdf",
            },
            {
                input: "flight_booking_confirmation.png",
                expectedDeterministicPlate: "ticket_booking_confirmation_ENG_2026_08_11.png",
                expectedExtension: "png",
            },
            {
                input: "flight_ticket.pdf",
                expectedDeterministicPlate: "ticket_flight_ENG_2026_08_11.pdf",
                expectedExtension: "pdf",
            },
            {
                input: "international_flight_itinerary.jpg",
                expectedDeterministicPlate: "ticket_international_itinerary_ENG_2026_08_11.jpg",
                expectedExtension: "jpg",
            },
        ];

        test.each(flightTestCases)(
            "generates standardized Spec 3.0 plate name with deterministic date for: $input",
            ({ input, expectedDeterministicPlate, expectedExtension }) => {
                const parsed = parseFileName(input);
                const generated = generatePlateName(parsed, FIXED_DATE);
                expect(generated).toBe(expectedDeterministicPlate);
                validatePlateNameStructure(generated, expectedExtension);
            }
        );

        test.each(flightTestCases)(
            "processes, creates via API, and retrieves from SQLite for: $input",
            async ({ input, expectedExtension }) => {
                const postRes = await request(app)
                    .post("/api/v1/plate")
                    .send({ fileName: input });

                expect(postRes.status).toBe(201);
                const { id, generatedName } = postRes.body;

                validatePlateNameStructure(generatedName, expectedExtension);

                const getRes = await request(app).get(`/api/v1/plate/${id}`);
                expect(getRes.status).toBe(200);
                expect(getRes.body.id).toBe(id);
                expect(getRes.body.rawName).toBe(input);
                expect(getRes.body.generatedName).toBe(generatedName);

                const stored = getPlate(id);
                expect(stored).toBeDefined();
                expect(stored?.id).toBe(id);
                expect(stored?.rawName).toBe(input);
                expect(stored?.generatedName).toBe(generatedName);
                expect(stored?.createdAt).toBe(getRes.body.createdAt);
            }
        );

    });

    // =========================================================================
    // 4. Bank Document Use Cases
    // =========================================================================
    describe("Bank Document Use Cases", () => {

        const bankTestCases = [
            {
                input: "bank_statement.pdf",
                expectedDeterministicPlate: "report_bank_ENG_2026_08_11.pdf",
                expectedExtension: "pdf",
            },
            {
                input: "hdfc_bank_statement.csv",
                expectedDeterministicPlate: "report_hdfc_bank_ENG_2026_08_11.csv",
                expectedExtension: "csv",
            },
            {
                input: "bank_transaction_history.xlsx",
                expectedDeterministicPlate: "document_bank_transaction_history_ENG_2026_08_11.xlsx",
                expectedExtension: "xlsx",
            },
        ];

        test.each(bankTestCases)(
            "generates standardized Spec 3.0 plate name with deterministic date for: $input",
            ({ input, expectedDeterministicPlate, expectedExtension }) => {
                const parsed = parseFileName(input);
                const generated = generatePlateName(parsed, FIXED_DATE);
                expect(generated).toBe(expectedDeterministicPlate);
                validatePlateNameStructure(generated, expectedExtension);
            }
        );

        test.each(bankTestCases)(
            "processes, creates via API, and retrieves from SQLite for: $input",
            async ({ input, expectedExtension }) => {
                const postRes = await request(app)
                    .post("/api/v1/plate")
                    .send({ fileName: input });

                expect(postRes.status).toBe(201);
                const { id, generatedName } = postRes.body;

                validatePlateNameStructure(generatedName, expectedExtension);

                const getRes = await request(app).get(`/api/v1/plate/${id}`);
                expect(getRes.status).toBe(200);
                expect(getRes.body.id).toBe(id);
                expect(getRes.body.rawName).toBe(input);
                expect(getRes.body.generatedName).toBe(generatedName);

                const stored = getPlate(id);
                expect(stored).toBeDefined();
                expect(stored?.id).toBe(id);
                expect(stored?.rawName).toBe(input);
                expect(stored?.generatedName).toBe(generatedName);
                expect(stored?.createdAt).toBe(getRes.body.createdAt);
            }
        );

    });

    // =========================================================================
    // 5. Cinema Ticket Use Cases
    // =========================================================================
    describe("Cinema Ticket Use Cases", () => {

        const cinemaTestCases = [
            {
                input: "imax_movie_booking_ticket.pdf",
                expectedDeterministicPlate: "ticket_imax_movie_booking_ENG_2026_08_11.pdf",
                expectedExtension: "pdf",
            },
            {
                input: "cinema_ticket.png",
                expectedDeterministicPlate: "ticket_cinema_ENG_2026_08_11.png",
                expectedExtension: "png",
            },
            {
                input: "movie_booking_confirmation.jpg",
                expectedDeterministicPlate: "video_booking_confirmation_ENG_2026_08_11.jpg",
                expectedExtension: "jpg",
            },
        ];

        test.each(cinemaTestCases)(
            "generates standardized Spec 3.0 plate name with deterministic date for: $input",
            ({ input, expectedDeterministicPlate, expectedExtension }) => {
                const parsed = parseFileName(input);
                const generated = generatePlateName(parsed, FIXED_DATE);
                expect(generated).toBe(expectedDeterministicPlate);
                validatePlateNameStructure(generated, expectedExtension);
            }
        );

        test.each(cinemaTestCases)(
            "processes, creates via API, and retrieves from SQLite for: $input",
            async ({ input, expectedExtension }) => {
                const postRes = await request(app)
                    .post("/api/v1/plate")
                    .send({ fileName: input });

                expect(postRes.status).toBe(201);
                const { id, generatedName } = postRes.body;

                validatePlateNameStructure(generatedName, expectedExtension);

                const getRes = await request(app).get(`/api/v1/plate/${id}`);
                expect(getRes.status).toBe(200);
                expect(getRes.body.id).toBe(id);
                expect(getRes.body.rawName).toBe(input);
                expect(getRes.body.generatedName).toBe(generatedName);

                const stored = getPlate(id);
                expect(stored).toBeDefined();
                expect(stored?.id).toBe(id);
                expect(stored?.rawName).toBe(input);
                expect(stored?.generatedName).toBe(generatedName);
                expect(stored?.createdAt).toBe(getRes.body.createdAt);
            }
        );

    });

    // =========================================================================
    // 6. Filename Format Validation
    // =========================================================================
    describe("Filename Format Validation", () => {

        test("does not include dapa platform prefix", () => {
            const parsed = parseFileName("chennai_bus_ticket.png");
            const name = generatePlateName(parsed, FIXED_DATE);
            expect(name.startsWith("dapa_")).toBe(false);
            expect(name).toBe("ticket_chennai_bus_ENG_2026_08_11.png");
            validatePlateNameStructure(name, "png");
        });

        test("ignores PLATFORM environment variable and omits prefix", () => {
            process.env.PLATFORM = "myplatform";
            const parsed = parseFileName("chennai_bus_ticket.png");
            const name = generatePlateName(parsed, FIXED_DATE);
            expect(name.startsWith("myplatform_")).toBe(false);
            expect(name.startsWith("dapa_")).toBe(false);
            validatePlateNameStructure(name, "png");
            delete process.env.PLATFORM;
        });

        test("validates YYYY_MM_DD date code generation across various dates", () => {
            expect(generateDateCode(new Date(2026, 0, 5))).toBe("2026_01_05");
            expect(generateDateCode(new Date(2026, 7, 11))).toBe("2026_08_11");
            expect(generateDateCode(new Date(2026, 9, 20))).toBe("2026_10_20");
            expect(generateDateCode(new Date(2026, 11, 25))).toBe("2026_12_25");
        });

        test("does not duplicate original raw filename in generated plate", () => {
            const raw = "railway_booking_confirmation.jpg";
            const parsed = parseFileName(raw);
            const plate = generatePlateName(parsed, FIXED_DATE);

            expect(plate).not.toContain(raw);
            // Spec 3.0: full words preserved
            expect(plate).toContain("railway");
            expect(plate).toContain("booking");
            expect(plate).toContain("confirmation");
            expect(plate).toBe("image_railway_booking_confirmation_ENG_2026_08_11.jpg");
        });

        test("ensures components appear in exact canonical order: category_title_LANG_date.ext", () => {
            const parsed = parseFileName("chennai_to_bangalore_train_ticket.pdf");
            const plate = generatePlateName(parsed, FIXED_DATE);
            const segments = plate.substring(0, plate.lastIndexOf(".")).split("_");

            expect(segments[0]).toBe("ticket"); // category
            // title tokens: chennai, bangalore, train (ticket was removed as category)
            expect(segments[1]).toBe("chennai");
            expect(segments[2]).toBe("bangalore");
            expect(segments[3]).toBe("train");
            // language
            expect(segments[4]).toBe("ENG");
            // date
            expect(segments[5]).toBe("2026");
            expect(segments[6]).toBe("08");
            expect(segments[7]).toBe("11");
        });

    });

    // =========================================================================
    // 7. Extension Handling
    // =========================================================================
    describe("Extension Handling", () => {

        test.each([
            ["document.pdf", "pdf"],
            ["image.png", "png"],
            ["photo.jpg", "jpg"],
            ["data.csv", "csv"],
            ["sheet.xlsx", "xlsx"],
        ])("preserves supported extension %s as %s", (filename, ext) => {
            const parsed = parseFileName(filename);
            expect(parsed.extension).toBe(ext);
            const plate = generatePlateName(parsed, FIXED_DATE);
            expect(plate.endsWith(`.${ext}`)).toBe(true);
        });

        test("applies nakf fallback when input has no extension", () => {
            const parsed = parseFileName("train_booking_ticket");
            expect(parsed.extension).toBe("");
            const plate = generatePlateName(parsed, FIXED_DATE);
            expect(plate.endsWith(".nakf")).toBe(true);
            expect(plate).toBe("ticket_train_booking_ENG_2026_08_11.nakf");
        });

        test("applies error when input ends with a dot (fileName is invalid)", () => {
            expect(() => parseFileName("train_booking_ticket.")).toThrow("fileName is invalid");
        });

        test("normalizes uppercase extension to lowercase", () => {
            const parsed = parseFileName("flight_booking_ticket.PDF");
            expect(parsed.extension).toBe("pdf");
            const plate = generatePlateName(parsed, FIXED_DATE);
            expect(plate.endsWith(".pdf")).toBe(true);
            expect(plate).toBe("ticket_flight_booking_ENG_2026_08_11.pdf");
        });

        test("handles filename with multiple dots correctly", () => {
            const parsed = parseFileName("train.ticket.confirmation.pdf");
            expect(parsed.extension).toBe("pdf");
            const plate = generatePlateName(parsed, FIXED_DATE);
            // 'ticket' at token[1] is category; remaining = ['train','confirmation']
            expect(plate).toBe("ticket_train_confirmation_ENG_2026_08_11.pdf");
        });

        test("rejects filenames with leading and trailing whitespace", () => {
            expect(() => parseFileName("   chennai_bus_ticket.png   ")).toThrow("fileName is invalid");
        });

        test("handles filename with multiple mixed spaces, dashes, and underscores", () => {
            const parsed = parseFileName("chennai---to___bangalore   train..ticket.pdf");
            expect(parsed.extension).toBe("pdf");
            // 'ticket' found at some token, removed; title contains remaining full words
            const plate = generatePlateName(parsed, FIXED_DATE);
            validatePlateNameStructure(plate, "pdf");
            expect(plate).toContain("chennai");
            expect(plate).toContain("bangalore");
            expect(plate).toContain("train");
        });

    });

    // =========================================================================
    // 8. SQLite Persistence
    // =========================================================================
    describe("SQLite Persistence", () => {

        test("persists generated record and retrieves with identical fields", () => {
            const record = createPlate("railway_booking_confirmation.jpg");
            expect(record.id).toBeDefined();

            expect(getPlate(record.id)).toBeUndefined();

            const rawName = "railway_booking_confirmation.jpg";
            const { savePlate } = require("../src/db");
            savePlate(record, rawName);

            const retrieved = getPlate(record.id);
            expect(retrieved).toBeDefined();
            expect(retrieved?.id).toBe(record.id);
            expect(retrieved?.rawName).toBe(rawName);
            expect(retrieved?.generatedName).toBe(record.generatedName);
            expect(retrieved?.createdAt).toBeDefined();
            expect(new Date(retrieved!.createdAt).toISOString()).toBe(retrieved!.createdAt);
        });

        test("returns undefined when retrieving non-existent UUID from database", () => {
            const nonExistent = getPlate("11111111-2222-3333-4444-555555555555");
            expect(nonExistent).toBeUndefined();
        });

        test("ensures test isolation via clearPlates", () => {
            const record = createPlate("bank_statement.pdf");
            const { savePlate } = require("../src/db");
            savePlate(record, "bank_statement.pdf");

            expect(getPlate(record.id)).toBeDefined();
            clearPlates();
            expect(getPlate(record.id)).toBeUndefined();
        });

    });

    // =========================================================================
    // 9. API Validation and Error Handling
    // =========================================================================
    describe("API Validation and Error Handling", () => {

        test("returns 400 when fileName property is missing in request body", async () => {
            const res = await request(app)
                .post("/api/v1/plate")
                .send({});

            expect(res.status).toBe(400);
            expect(res.body).toEqual({
                error: {
                    code: "MISSING_FIELD",
                    message: "fileName is required"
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
                    message: "fileName is required"
                }
            });
        });

        test("returns 400 when fileName is whitespace only", async () => {
            const res = await request(app)
                .post("/api/v1/plate")
                .send({ fileName: "     " });

            expect(res.status).toBe(400);
            expect(res.body).toEqual({
                error: {
                    code: "MISSING_FIELD",
                    message: "fileName is required"
                }
            });
        });

        test.each([
            ["number", 12345],
            ["boolean", true],
            ["null", null],
            ["array", ["train_ticket.pdf"]],
            ["object", { name: "train_ticket.pdf" }],
        ])("returns 400 when fileName is of non-string type: %s", async (_, invalidValue) => {
            const res = await request(app)
                .post("/api/v1/plate")
                .send({ fileName: invalidValue });

            expect(res.status).toBe(400);
            expect(res.body).toEqual({
                error: {
                    code: "INVALID_FIELD_TYPE",
                    message: "fileName must be a string"
                }
            });
        });

        test("returns 404 when GET /api/v1/plate/:id is called with unknown UUID", async () => {
            const res = await request(app)
                .get("/api/v1/plate/99999999-9999-9999-9999-999999999999");

            expect(res.status).toBe(404);
            expect(res.body).toEqual({
                error: {
                    code: "PLATE_NOT_FOUND",
                    message: "Plate not found"
                }
            });
        });

        test("returns 400 when GET /api/v1/plate/:id is called with arbitrary invalid UUID string", async () => {
            const res = await request(app)
                .get("/api/v1/plate/arbitrary-missing-id");

            expect(res.status).toBe(400);
            expect(res.body).toEqual({
                error: {
                    code: "INVALID_PLATE_ID",
                    message: "Invalid plate id"
                }
            });
        });

    });

});
