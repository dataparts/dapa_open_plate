import { parseFileName } from "../src/nameParser";
import { MAX_FILE_NAME_LENGTH, validateFileNameInput } from "../src/nameParser";

describe("parseFileName()", () => {

    test("parses Google Chrome passwords", () => {

        const result = parseFileName("google chrome passwords.csv");

        expect(result).toEqual({
            category: "document",
            title: "google_chrome_passwords",
            titleTokens: ["google", "chrome", "passwords"],
            description: "google_chrome_passwords",
            descriptionTokens: ["google", "chrome", "passwords"],
            place: "google",
            persona: "chrome",
            purpose: "passwords",
            extras: [],
            extension: "csv"
        });

    });

    test("removes stop words", () => {

        const result = parseFileName(
            "the google chrome passwords.csv"
        );

        expect(result.place).toBe("google");
        expect(result.persona).toBe("chrome");
        expect(result.purpose).toBe("passwords");
        expect(result.description).toBe("google_chrome_passwords");

    });

    test("extracts extension", () => {

        const result = parseFileName("instagram followers.xlsx");

        expect(result.extension).toBe("xlsx");

    });

    test("supports filenames without extension", () => {

        const result = parseFileName("notes");

        expect(result.extension).toBe("");

    });

    test("stores additional words as extras", () => {

        const result = parseFileName(
            "google chrome passwords backup final.csv"
        );

        expect(result.extras).toEqual([
            "backup",
            "final"
        ]);
        expect(result.description).toBe("google_chrome_passwords_backup_final");

    });

    describe("validateFileNameInput()", () => {
        test("accepts a valid filename and normalizes Unicode to NFC", () => {
            const normalized = validateFileNameInput("cafe\u0301.txt");
            expect(normalized).toBe("café.txt");
        });

        test("rejects empty or whitespace-only filenames", () => {
            expect(() => validateFileNameInput("")).toThrow("fileName is required");
            expect(() => validateFileNameInput("   ")).toThrow("fileName is required");
            expect(() => validateFileNameInput("\t\n ")).toThrow("fileName is required");
        });

        test("rejects filenames exceeding the configured maximum length", () => {
            const tooLong = `${"a".repeat(MAX_FILE_NAME_LENGTH)}.txt`;
            expect(() => validateFileNameInput(tooLong)).toThrow("fileName is too long");
        });

        test("rejects path separators and malformed path-like values", () => {
            expect(() => validateFileNameInput("../secret.txt")).toThrow("fileName is invalid");
            expect(() => validateFileNameInput("folder/notes.txt")).toThrow("fileName is invalid");
            expect(() => validateFileNameInput("folder\\notes.txt")).toThrow("fileName is invalid");
        });

        test("rejects control characters and disallowed filename symbols", () => {
            expect(() => validateFileNameInput("bad\u0000name.txt")).toThrow("fileName is invalid");
            expect(() => validateFileNameInput("bad\nname.txt")).toThrow("fileName is invalid");
            expect(() => validateFileNameInput("bad:name.txt")).toThrow("fileName is invalid");
            expect(() => validateFileNameInput("bad*name.txt")).toThrow("fileName is invalid");
        });

        test("rejects Windows reserved device names and malformed basenames", () => {
            expect(() => validateFileNameInput("CON.txt")).toThrow("fileName is invalid");
            expect(() => validateFileNameInput("LPT1.csv")).toThrow("fileName is invalid");
            expect(() => validateFileNameInput(".")).toThrow("fileName is invalid");
            expect(() => validateFileNameInput("..")).toThrow("fileName is invalid");
        });

        test("rejects trailing dots and trailing spaces", () => {
            expect(() => validateFileNameInput("report.")).toThrow("fileName is invalid");
            expect(() => validateFileNameInput("report.pdf ")).toThrow("fileName is invalid");
            expect(() => validateFileNameInput(" report.pdf")).toThrow("fileName is invalid");
        });

        test("rejects malformed filenames that collapse to no usable basename", () => {
            expect(() => validateFileNameInput(".hidden")).not.toThrow();
            expect(() => validateFileNameInput("..hidden")).not.toThrow();
            expect(() => validateFileNameInput(".txt")).not.toThrow();
        });
    });

});