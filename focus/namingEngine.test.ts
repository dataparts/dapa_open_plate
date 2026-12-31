import {
    generateDateCode,
    generatePlateName,
    generateFileName,
    parseFileName,
    parseStructuredInput,
    generateCode,
    tokenize,
    validateFileNameInput,
    decodeFileName,
    validateOpenPlateName,
    generateTransformationTrace,
    DEFAULT_LANGUAGE,
    FALLBACK_EXTENSION,
    CATEGORIES,
    StructuredPlateInput
} from "../src/engine";

describe("Pure TypeScript Naming Engine (src/engine) - Spec 3.0 Universal Format", () => {

    describe("Task 1.1: Pure TypeScript Module", () => {
        test("exports all required functions and constants without runtime errors", () => {
            expect(typeof generateDateCode).toBe("function");
            expect(typeof generatePlateName).toBe("function");
            expect(typeof generateFileName).toBe("function");
            expect(typeof parseFileName).toBe("function");
            expect(typeof parseStructuredInput).toBe("function");
            expect(typeof generateCode).toBe("function");
            expect(typeof tokenize).toBe("function");
            expect(typeof validateFileNameInput).toBe("function");
            expect(typeof decodeFileName).toBe("function");
            expect(typeof validateOpenPlateName).toBe("function");
            expect(typeof generateTransformationTrace).toBe("function");
            expect(DEFAULT_LANGUAGE).toBe("ENG");
            expect(FALLBACK_EXTENSION).toBe("nakf");
            expect(CATEGORIES).toContain("ticket");
            expect(CATEGORIES).toContain("invoice");
            expect(CATEGORIES).toContain("report");
            expect(CATEGORIES).toContain("audio");
            expect(CATEGORIES).toContain("image");
            expect(CATEGORIES).toContain("video");
            expect(CATEGORIES).toContain("document");
            expect(CATEGORIES).toContain("archive");
            expect(CATEGORIES).toContain("other");
        });
    });

    describe("Task 1.2: Structured Input Interface & Canonical Examples", () => {
        test("canonical example 1: train ticket.pdf -> ticket_train_ENG_2026_12_18.pdf", () => {
            const date = "2026_12_18";

            const freeTextResult = generateFileName("train ticket.pdf", { date });

            const structuredInput: StructuredPlateInput = {
                category: "ticket",
                title: "train",
                extension: "pdf"
            };

            const structuredResult = generateFileName(structuredInput, { date });

            expect(freeTextResult.generatedName).toBe("ticket_train_ENG_2026_12_18.pdf");
            expect(structuredResult.generatedName).toBe("ticket_train_ENG_2026_12_18.pdf");
            expect(structuredResult.parsed.category).toBe("ticket");
            expect(structuredResult.parsed.title).toBe("train");
        });

        test("canonical example 2: invoice acme.pdf -> invoice_acme_ENG_2026_11_24.pdf", () => {
            const date = "2026_11_24";

            const freeTextResult = generateFileName("invoice acme.pdf", { date });

            const structuredInput: StructuredPlateInput = {
                category: "invoice",
                title: "acme",
                extension: "pdf"
            };

            const structuredResult = generateFileName(structuredInput, { date });

            expect(freeTextResult.generatedName).toBe("invoice_acme_ENG_2026_11_24.pdf");
            expect(structuredResult.generatedName).toBe("invoice_acme_ENG_2026_11_24.pdf");
            expect(structuredResult.parsed.category).toBe("invoice");
            expect(structuredResult.parsed.title).toBe("acme");
        });

        test("canonical example 3: audio natesha kauthuvam with creator/event and TAM language", () => {
            const date = "2026_11_24";

            const structuredInput: StructuredPlateInput = {
                category: "audio",
                title: "natesha_kauthuvam",
                creatorOrEvent: "soundarya_sriram_margazhi_festival",
                language: "TAM",
                extension: "mp3"
            };

            const result = generateFileName(structuredInput, { date });

            expect(result.generatedName).toBe("audio_natesha_kauthuvam_soundarya_sriram_margazhi_festival_TAM_2026_11_24.mp3");
            expect(result.parsed.category).toBe("audio");
            expect(result.parsed.title).toBe("natesha_kauthuvam");
            expect(result.parsed.creatorOrEvent).toBe("soundarya_sriram_margazhi_festival");
        });

        test("structured input with legacy place, persona, purpose produces valid universal format", () => {
            const date = "2026_10_23";

            const structuredInput: StructuredPlateInput = {
                place: "google",
                persona: "chrome",
                purpose: "passwords",
                extension: "csv"
            };

            const result = generateFileName(structuredInput, { date });

            expect(result.generatedName).toBe("document_google_chrome_passwords_ENG_2026_10_23.csv");
            expect(result.parsed.category).toBe("document");
            expect(result.parsed.title).toBe("google_chrome_passwords");
        });

        test("supports custom date and language in structured input", () => {
            const structured: StructuredPlateInput = {
                category: "image",
                title: "github_octocat_profile",
                date: "2026_05_15",
                language: "KOR",
                extension: "png"
            };

            const result = generateFileName(structured);
            expect(result.generatedName).toBe("image_github_octocat_profile_KOR_2026_05_15.png");
        });

        test("handles missing components gracefully with fallback extension", () => {
            const structured: StructuredPlateInput = {
                category: "report",
                title: "annual"
            };

            const date = "2026_08_11";
            const result = generateFileName(structured, { date });
            expect(result.generatedName).toBe("report_annual_ENG_2026_08_11.nakf");
        });

        test("preserves meaningful words in full without consonant reduction", () => {
            expect(generateCode("train")).toBe("train");
            expect(generateCode("ticket")).toBe("ticket");
            expect(generateCode("statement")).toBe("statement");
            expect(generateCode("report")).toBe("report");
            expect(generateCode("google")).toBe("google");
            expect(generateCode("chrome")).toBe("chrome");
            expect(generateCode("passwords")).toBe("passwords");
            expect(generateCode("project")).toBe("project");
            expect(generateCode("nitish")).toBe("nitish");
            expect(generateCode("kothavale")).toBe("kothavale");
        });
    });

    describe("Task 1.3: Free-Text Category & Filename Generation Preservation", () => {
        test("canonical example: train ticket.pdf -> ticket_train_ENG_2026_12_18.pdf", () => {
            const date = "2026_12_18";
            const { generatedName } = generateFileName("train ticket.pdf", { date });
            expect(generatedName).toBe("ticket_train_ENG_2026_12_18.pdf");
        });

        test("preserves full words (e.g. nitish kothavale.pdf)", () => {
            const date = "2026_11_24";
            const { generatedName } = generateFileName("nitish kothavale.pdf", { date });
            expect(generatedName).toBe("document_nitish_kothavale_ENG_2026_11_24.pdf");
            expect(generatedName).not.toContain("ntsh");
            expect(generatedName).not.toContain("kthv");
        });

        test("audio file extension automatically categorizes as audio", () => {
            const date = "2026_11_24";
            const { generatedName } = generateFileName("recording lecture.mp3", { date });
            expect(generatedName).toBe("audio_lecture_ENG_2026_11_24.mp3");
        });

        test("fallback extension: nakf in lowercase when extension is omitted", () => {
            const date = "2026_10_20";
            const { generatedName } = generateFileName("notes", { date });
            expect(generatedName).toBe("document_notes_ENG_2026_10_20.nakf");
        });

        test("replaces spaces and separators with single underscores without duplicates", () => {
            const date = "2026_11_24";
            const { generatedName } = generateFileName("train   -- ticket __ v2.pdf", { date });
            expect(generatedName).toBe("ticket_train_v2_ENG_2026_11_24.pdf");
        });
    });

    describe("Task 1.4: Filename Decoding & Backward Compatibility", () => {
        test("decodes canonical universal filename into category, title, language, and date", () => {
            const decoded = decodeFileName("ticket_train_ENG_2026_12_18.pdf");
            expect(decoded).not.toBeNull();
            expect(decoded).toEqual({
                category: "ticket",
                title: "train",
                creatorOrEvent: undefined,
                language: "ENG",
                date: {
                    raw: "2026_12_18",
                    year: 2026,
                    month: 12,
                    day: 18
                },
                extension: "pdf",
                description: "train",
                descriptionTokens: ["train"],
                place: "ticket",
                persona: "train",
                purpose: undefined,
                extras: []
            });
        });

        test("decodes complex audio filename with creator/event tokens and TAM language", () => {
            const decoded = decodeFileName("audio_natesha_kauthuvam_soundarya_sriram_margazhi_festival_TAM_2026_11_24.mp3");
            expect(decoded).not.toBeNull();
            expect(decoded?.category).toBe("audio");
            expect(decoded?.title).toBe("natesha_kauthuvam_soundarya_sriram_margazhi_festival");
            expect(decoded?.language).toBe("TAM");
            expect(decoded?.date.raw).toBe("2026_11_24");
            expect(decoded?.extension).toBe("mp3");
        });

        test("decodes legacy Spec 2.0 filename gracefully preserving backwards-compatible fields", () => {
            const decoded = decodeFileName("train_ticket_usen_2026_11_24.pdf");
            expect(decoded).not.toBeNull();
            expect(decoded?.description).toBe("train_ticket");
            expect(decoded?.date.raw).toBe("2026_11_24");
            expect(decoded?.extension).toBe("pdf");
        });

        test("decodes legacy Spec 1.0 abbreviated filename gracefully", () => {
            const decoded = decodeFileName("gogl_chrm_pswd_usen_2026_10_23.csv");
            expect(decoded).not.toBeNull();
            expect(decoded?.description).toBe("gogl_chrm_pswd");
            expect(decoded?.date.raw).toBe("2026_10_23");
            expect(decoded?.extension).toBe("csv");
        });

        test("returns null for non-conforming or invalid names", () => {
            expect(decodeFileName("")).toBeNull();
            expect(decodeFileName("random_file.csv")).toBeNull();
            expect(decodeFileName("ticket_2026_11_24.pdf")).toBeNull(); // missing language
            expect(decodeFileName("ticket_train_ENG_99_11_24.pdf")).toBeNull(); // 2-digit year
            expect(decodeFileName("ticket_train_ENG_2026_13_24.pdf")).toBeNull(); // invalid month 13
            expect(decodeFileName("not-a-filename")).toBeNull();
        });
    });

    describe("Task 1.5: Filename Validation", () => {
        test("validates canonical universal filename successfully", () => {
            const result = validateOpenPlateName("ticket_train_ENG_2026_12_18.pdf");
            expect(result.isValid).toBe(true);
            expect(result.errors).toHaveLength(0);
            expect(result.decoded).toBeDefined();
            expect(result.decoded?.category).toBe("ticket");
            expect(result.decoded?.title).toBe("train");
        });

        test("validates filename with fallback extension nakf", () => {
            const result = validateOpenPlateName("report_annual_ENG_2026_08_11.nakf");
            expect(result.isValid).toBe(true);
            expect(result.errors).toHaveLength(0);
        });

        test("reports precise errors for empty or whitespace-only names", () => {
            const result = validateOpenPlateName("   ");
            expect(result.isValid).toBe(false);
            expect(result.errors).toContain("Filename must be a non-empty string.");
        });

        test("reports error when extension is missing", () => {
            const result = validateOpenPlateName("ticket_train_ENG_2026_12_18");
            expect(result.isValid).toBe(false);
            expect(result.errors).toContain("Filename must have an extension preceded by a dot.");
        });

        test("reports error for invalid calendar dates (e.g. month 13 or Feb 30)", () => {
            const result1 = validateOpenPlateName("invoice_acme_ENG_2026_13_01.csv");
            expect(result1.isValid).toBe(false);
            expect(result1.errors).toContain("Date month must be between 01 and 12.");

            const result2 = validateOpenPlateName("invoice_acme_ENG_2026_02_30.csv");
            expect(result2.isValid).toBe(false);
            expect(result2.errors.some(e => e.includes("invalid for month 2"))).toBe(true);
        });

        test("correctly handles leap year validation for Feb 29", () => {
            // 2024 is leap year
            const leapValid = validateOpenPlateName("report_summary_ENG_2024_02_29.csv");
            expect(leapValid.isValid).toBe(true);

            // 2026 is NOT leap year
            const leapInvalid = validateOpenPlateName("report_summary_ENG_2026_02_29.csv");
            expect(leapInvalid.isValid).toBe(false);
            expect(leapInvalid.errors.some(e => e.includes("invalid for month 2"))).toBe(true);
        });
    });

    describe("Task 1.6: Transformation Trace", () => {
        test("generates exact transformation trace with category and title steps", () => {
            const date = "2026_12_18";
            const trace = generateTransformationTrace("train ticket.pdf", { date });

            expect(trace.generatedName).toBe("ticket_train_ENG_2026_12_18.pdf");
            expect(trace.steps.length).toBeGreaterThanOrEqual(5);

            // 1. category
            expect(trace.steps[0].outputSegment).toBe("ticket");
            expect(trace.steps[0].appliedRule).toBe("category_explicit");

            // 2. title token: train
            expect(trace.steps[1].outputSegment).toBe("train");
            expect(trace.steps[1].appliedRule).toBe("full_word");

            // 3. language
            expect(trace.steps[2].outputSegment).toBe("ENG");
            expect(trace.steps[2].appliedRule).toBe("language_default");

            // 4. date
            expect(trace.steps[3].outputSegment).toBe("2026_12_18");
            expect(trace.steps[3].appliedRule).toBe("date_format");

            // 5. extension
            expect(trace.steps[4].outputSegment).toBe("pdf");
            expect(trace.steps[4].appliedRule).toBe("extension_preserved");
        });
    });

    describe("Task 1.7: Determinism", () => {
        test("verifies deterministic generation produces identical names for identical inputs", () => {
            const date = "2026_10_23";
            const res1 = generateFileName("google chrome passwords.csv", { date });
            const res2 = generateFileName("google chrome passwords.csv", { date });

            expect(res1.generatedName).toBe(res2.generatedName);
            expect(res1.generatedName).toBe("document_google_chrome_passwords_ENG_2026_10_23.csv");
        });
    });

    describe("Task 1.8: Round-Trip Testing Across Varied Inputs", () => {
        test("round-trip testing: decode(generate(input)) preserves components across 100+ varied inputs", () => {
            const baseWords = [
                "google", "chrome", "passwords", "project", "report",
                "statement", "finance", "audit", "invoice", "receipt",
                "contract", "summary", "analysis", "system", "client",
                "server", "database", "backup", "export", "import"
            ];
            const extensions = ["pdf", "csv", "xlsx", "docx", "txt", "json", "png", "zip", ""];
            const dates = [
                "2026_01_01", "2026_02_28", "2024_02_29", "2026_04_30",
                "2026_07_15", "2026_09_20", "2026_10_23", "2026_12_31"
            ];

            let count = 0;
            for (let i = 0; i < baseWords.length; i++) {
                for (let j = 0; j < 5; j++) {
                    const w1 = baseWords[i];
                    const w2 = baseWords[(i + j + 1) % baseWords.length];
                    const w3 = baseWords[(i + j + 2) % baseWords.length];
                    const ext = extensions[(i + j) % extensions.length];
                    const dateStr = dates[(i + j) % dates.length];

                    const rawName = ext ? `${w1} ${w2} ${w3}.${ext}` : `${w1} ${w2} ${w3}`;
                    const { generatedName, parsed } = generateFileName(rawName, { date: dateStr });

                    // Validate generated name format
                    const validation = validateOpenPlateName(generatedName);
                    expect(validation.isValid).toBe(true);
                    expect(validation.errors).toHaveLength(0);

                    // Decode generated name
                    const decoded = decodeFileName(generatedName);
                    expect(decoded).not.toBeNull();
                    if (!decoded) continue;

                    // Verify preserved information
                    expect(decoded.category).toBe(parsed.category);
                    expect(decoded.title).toBe(parsed.title);
                    expect(decoded.date.raw).toBe(dateStr);
                    const expectedExt = parsed.extension || FALLBACK_EXTENSION.toLowerCase();
                    expect(decoded.extension).toBe(expectedExt.toLowerCase());

                    count++;
                }
            }

            expect(count).toBeGreaterThanOrEqual(100);
        });
    });
});
