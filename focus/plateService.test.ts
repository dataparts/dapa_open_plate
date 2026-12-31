import {
    createPlate,
    generateDateCode,
    generatePlateName,
} from "../src/plateService";

import { parseFileName } from "../src/nameParser";

describe("plateService", () => {

    describe("generateDateCode()", () => {

        test("generates the correct YYYY_MM_DD date code for August 11, 2026", () => {
            const date = new Date(2026, 7, 11); // August 11, 2026
            expect(generateDateCode(date)).toBe("2026_08_11");
        });

        test("generates the correct YYYY_MM_DD date code with zero-padding for January 5, 2026", () => {
            const date = new Date(2026, 0, 5); // January 5, 2026
            expect(generateDateCode(date)).toBe("2026_01_05");
        });

        test("generates the correct YYYY_MM_DD date code for October 20, 2026", () => {
            const date = new Date(2026, 9, 20); // October 20, 2026
            expect(generateDateCode(date)).toBe("2026_10_20");
        });

    });

    describe("generatePlateName()", () => {

        test("creates the expected Open Plate filename without dapa prefix and with YYYY_MM_DD date code", () => {
            const parsed = parseFileName(
                "google chrome passwords.csv"
            );

            const date = new Date(2026, 9, 23); // October 23, 2026

            expect(
                generatePlateName(parsed, date)
            ).toBe(
                "document_google_chrome_passwords_ENG_2026_10_23.csv"
            );
        });

        test("canonical train ticket example: ticket_train_ENG_2026_11_24.pdf", () => {
            const parsed = parseFileName("train ticket.pdf");
            const date = new Date(2026, 10, 24);

            expect(
                generatePlateName(parsed, date)
            ).toBe(
                "ticket_train_ENG_2026_11_24.pdf"
            );
        });

        test("uses nakf when no extension exists", () => {
            const parsed = parseFileName("notes");

            const date = new Date(2026, 9, 20); // October 20, 2026

            expect(
                generatePlateName(parsed, date)
            ).toBe(
                "document_notes_ENG_2026_10_20.nakf"
            );
        });

        test("does not include any platform prefix even if environment variables exist", () => {
            process.env.PLATFORM = "demo";

            const parsed = parseFileName(
                "google chrome passwords.csv"
            );

            const date = new Date(2026, 7, 11);

            expect(
                generatePlateName(parsed, date)
            ).toBe(
                "document_google_chrome_passwords_ENG_2026_08_11.csv"
            );

            delete process.env.PLATFORM;
        });

        test("preserves language segment (ENG) and original extension", () => {
            const parsed = parseFileName("project report.pdf");
            const date = new Date(2026, 9, 20);
            const name = generatePlateName(parsed, date);
            expect(name).toBe("report_project_ENG_2026_10_20.pdf");
            expect(name.endsWith(".pdf")).toBe(true);
            expect(name).toContain("_ENG_");
            expect(name.startsWith("dapa_")).toBe(false);
        });

    });

    describe("createPlate()", () => {

        test("creates a complete Plate record without dapa prefix", () => {
            const plate = createPlate(
                "google chrome passwords.csv",
                new Date(2026, 9, 23)
            );

            expect(plate.id).toBeDefined();
            expect(typeof plate.id).toBe("string");
            expect(plate.rawName).toBe(
                "google chrome passwords.csv"
            );
            expect(plate.generatedName).toBe("document_google_chrome_passwords_ENG_2026_10_23.csv");
            expect(plate.generatedName.startsWith("dapa_")).toBe(false);

            expect(plate.parsed.description).toBe("google_chrome_passwords");
            expect(plate.parsed.place).toBe("google");
            expect(plate.parsed.persona).toBe("chrome");
            expect(plate.parsed.purpose).toBe("passwords");
        });

    });

});
