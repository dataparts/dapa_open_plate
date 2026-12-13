import {
  generateLocalPlate,
  decodeLocalPlate,
  validateLocalPlate
} from "../frontend/src/services/api";
import { StructuredPlateInput } from "../src/engine";

describe("Phase 2 Web Application: Frontend Engine Integration Tests (Tasks 2.1 - 2.5) - Spec 3.0 Full-Word Rules", () => {

    describe("Task 2.1: Shared Naming Engine Direct Integration", () => {
        test("frontend services directly invoke pure naming engine and yield expected full-word output", () => {
            const date = new Date(2026, 9, 23);
            const { generatedName, trace } = generateLocalPlate("google chrome passwords.csv", { date });

            expect(generatedName).toBe("document_google_chrome_passwords_ENG_2026_10_23.csv");
            expect(trace).toBeDefined();
            expect(trace.steps.length).toBeGreaterThanOrEqual(4);
        });
    });

    describe("Task 2.2: Filename Generation Interface (Free-Text & Structured)", () => {
        test("structured input and free-text generate identical results using identical rules", () => {
            const date = new Date(2026, 9, 23);
            const freeText = generateLocalPlate("google chrome passwords.csv", { date });

            const structuredInput: StructuredPlateInput = {
                category: "document",
                title: "google chrome passwords",
                extension: "csv"
            };
            const structured = generateLocalPlate(structuredInput, { date });

            expect(freeText.generatedName).toBe("document_google_chrome_passwords_ENG_2026_10_23.csv");
            expect(structured.generatedName).toBe("document_google_chrome_passwords_ENG_2026_10_23.csv");
            expect(structured.generatedName).toBe(freeText.generatedName);
        });

        test("canonical train ticket example: ticket_train_ENG_2026_11_24.pdf", () => {
            const date = new Date(2026, 10, 24);
            const result = generateLocalPlate("train ticket.pdf", { date });
            expect(result.generatedName).toBe("ticket_train_ENG_2026_11_24.pdf");
        });

        test("preserves full words without consonant reduction (e.g. nitish kothavale.pdf -> document_nitish_kothavale_ENG_...)", () => {
            const date = new Date(2026, 10, 24);
            const result = generateLocalPlate("nitish kothavale.pdf", { date });
            expect(result.generatedName).toBe("document_nitish_kothavale_ENG_2026_11_24.pdf");
            expect(result.generatedName).not.toContain("ntsh");
            expect(result.generatedName).not.toContain("kthv");
        });

        test("omits separate place or platform fields - structure is category_title_LANG_date.ext", () => {
            const date = new Date(2026, 10, 24);
            const result = generateLocalPlate("train ticket.pdf", { date });
            // Structure: ticket_train_ENG_2026_11_24.pdf
            const baseName = result.generatedName.replace(/\.pdf$/, "");
            const segments = baseName.split("_");
            expect(segments).toEqual(["ticket", "train", "ENG", "2026", "11", "24"]);
        });

        test("preserves file extension including nakf fallback", () => {
            const date = new Date(2026, 7, 11);
            const withExt = generateLocalPlate("report quarterly.pdf", { date });
            expect(withExt.generatedName).toBe("report_quarterly_ENG_2026_08_11.pdf");

            const withoutExt = generateLocalPlate("report quarterly", { date });
            expect(withoutExt.generatedName).toBe("report_quarterly_ENG_2026_08_11.nakf");
        });
    });

    describe("Task 2.3: Transformation Inspector (Engine Trace)", () => {
        test("trace reflects actual generator steps without separate UI approximation", () => {
            const date = new Date(2026, 9, 23);
            const { trace } = generateLocalPlate("google chrome passwords.csv", { date });

            // Spec 3.0 trace starts with category step, then title tokens
            expect(trace.steps.length).toBeGreaterThanOrEqual(4);
            // Language and date steps must be present
            expect(trace.steps.some(s => s.appliedRule === "language_default" || s.appliedRule === "language_normalized")).toBe(true);
            expect(trace.steps.some(s => s.appliedRule === "date_format")).toBe(true);
        });
    });

    describe("Task 2.4: Filename Decoding Interface", () => {
        test("decodes valid Spec 3.0 OpenPlate filename correctly", () => {
            const decoded = decodeLocalPlate("ticket_train_ENG_2026_11_24.pdf");
            expect(decoded).not.toBeNull();
            expect(decoded?.language).toBe("ENG");
            expect(decoded?.date.raw).toBe("2026_11_24");
            expect(decoded?.extension).toBe("pdf");
        });

        test("returns null for non-conforming or invalid names", () => {
            expect(decodeLocalPlate("invalid-filename.txt")).toBeNull();
            expect(decodeLocalPlate("")).toBeNull();
        });
    });

    describe("Task 2.5: Filename Validation Interface", () => {
        test("validates compliant Spec 3.0 filename successfully", () => {
            const res = validateLocalPlate("ticket_train_ENG_2026_11_24.pdf");
            expect(res.isValid).toBe(true);
            expect(res.errors).toHaveLength(0);
            expect(res.decoded).toBeDefined();
        });

        test("returns precise validation errors for invalid filename", () => {
            const res = validateLocalPlate("ticket_train_ENG_2026_02_30.csv");
            expect(res.isValid).toBe(false);
            expect(res.errors.length).toBeGreaterThan(0);
            expect(res.errors.some(e => e.includes("has only 28 days"))).toBe(true);
        });
    });
});
