/**
 * -----------------------------------------------------------------------------
 * Open Plate - Universal Naming Engine
 * -----------------------------------------------------------------------------
 * File: src/engine/generator.ts
 *
 * Filename generation and parsing logic supporting universal format:
 * <category>_<clear_full_word_title>[_<creator_or_event>]_<LANG>_<YYYY_MM_DD>.<extension>
 *
 * PURE TYPESCRIPT - NO Node.js, Express, or SQLite dependencies.
 * -----------------------------------------------------------------------------
 */

import { DEFAULT_CATEGORY, DEFAULT_LANGUAGE, FALLBACK_EXTENSION } from "./constants";
import {
    detectCategory,
    generateCode,
    normalizeLanguageCode,
    tokenize,
    validateFileNameInput
} from "./rules";
import { ParsedFileName, StructuredPlateInput } from "./types";

/**
 * Generate Open Plate date code from Date object or ISO string.
 * Format: YYYY_MM_DD
 *
 * Examples:
 * - 2026-10-23 -> 2026_10_23
 * - Date(2026, 7, 11) -> 2026_08_11
 */
export function generateDateCode(dateInput: Date | string = new Date()): string {
    if (typeof dateInput === "string") {
        const trimmed = dateInput.trim();
        // If already in YYYY_MM_DD format
        if (/^\d{4}_\d{2}_\d{2}$/.test(trimmed)) {
            return trimmed;
        }
        // If in YYYY-MM-DD or standard ISO format
        const isoMatch = trimmed.match(/^(\d{4})[-/.](\d{2})[-/.](\d{2})/);
        if (isoMatch) {
            return `${isoMatch[1]}_${isoMatch[2]}_${isoMatch[3]}`;
        }
        // Fall back to Date parsing
        const parsedDate = new Date(trimmed);
        if (!isNaN(parsedDate.getTime())) {
            const year = parsedDate.getFullYear();
            const month = String(parsedDate.getMonth() + 1).padStart(2, "0");
            const day = String(parsedDate.getDate()).padStart(2, "0");
            return `${year}_${month}_${day}`;
        }
    }

    const d = dateInput instanceof Date ? dateInput : new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");

    return `${year}_${month}_${day}`;
}

/**
 * Parse a raw free-text filename into Open Plate components.
 * Formats according to universal format:
 * <category>_<clear_full_word_title>[_<creator_or_event>]_<LANG>_<YYYY_MM_DD>.<extension>
 */
export function parseFileName(rawFileName: string): ParsedFileName {
    const input = validateFileNameInput(rawFileName);
    const trimmed = input.trim();

    const lastDot = trimmed.lastIndexOf(".");

    const extension =
        lastDot >= 0
            ? trimmed.substring(lastDot + 1).toLowerCase()
            : "";

    const filename =
        lastDot >= 0
            ? trimmed.substring(0, lastDot)
            : trimmed;

    const rawTokens = tokenize(filename);

    // Detect category and separate from title tokens
    const { category, remainingTokens } = detectCategory(rawTokens, extension);

    const titleCodes = remainingTokens
        .map(generateCode)
        .filter(Boolean);

    const title = titleCodes.length > 0 ? titleCodes.join("_") : "file";

    // Backward-compatibility aliases
    const description = title;
    const place = titleCodes.length > 0 ? titleCodes[0] : String(category);
    const persona = titleCodes.length > 1 ? titleCodes[1] : "";
    const purpose = titleCodes.length > 2 ? titleCodes[2] : "";
    const extras = titleCodes.length > 3 ? titleCodes.slice(3) : [];

    return {
        category,
        title,
        titleTokens: titleCodes,
        extension,
        description,
        descriptionTokens: titleCodes,
        place,
        persona,
        purpose,
        extras
    };
}

/**
 * Clean and process a component string into standardized full-word tokens.
 */
function processComponent(value?: string): string[] {
    if (!value || typeof value !== "string") {
        return [];
    }
    const tokens = tokenize(value);
    return tokens.map(generateCode).filter(Boolean);
}

/**
 * Convert structured input into standardized ParsedFileName components.
 */
export function parseStructuredInput(input: StructuredPlateInput): ParsedFileName {
    let extension = "";
    if (input.extension && typeof input.extension === "string") {
        extension = input.extension.trim().toLowerCase();
    }

    let explicitCategory = input.category;
    let titleTokens: string[] = [];
    let creatorOrEvent: string | undefined;

    if (input.title && typeof input.title === "string" && input.title.trim().length > 0) {
        titleTokens = processComponent(input.title);
    } else if (input.description && typeof input.description === "string" && input.description.trim().length > 0) {
        titleTokens = processComponent(input.description);
    } else {
        // Legacy structured fields: place, persona, purpose, extra
        const placeTokens = processComponent(input.place);
        const personaTokens = processComponent(input.persona);
        const purposeTokens = processComponent(input.purpose);

        let extraTokens: string[] = [];
        if (Array.isArray(input.extra)) {
            for (const item of input.extra) {
                extraTokens.push(...processComponent(item));
            }
        } else if (input.extra) {
            extraTokens.push(...processComponent(input.extra));
        }

        const legacyCombined = [
            ...placeTokens,
            ...personaTokens,
            ...purposeTokens,
            ...extraTokens
        ];

        titleTokens = legacyCombined;
    }

    if (input.creatorOrEvent && typeof input.creatorOrEvent === "string" && input.creatorOrEvent.trim().length > 0) {
        const creatorTokens = processComponent(input.creatorOrEvent);
        if (creatorTokens.length > 0) {
            creatorOrEvent = creatorTokens.join("_");
        }
    }

    // Detect or validate category
    const { category, remainingTokens } = detectCategory(titleTokens, extension, explicitCategory);

    const finalTitleTokens = remainingTokens;
    const title = finalTitleTokens.length > 0 ? finalTitleTokens.join("_") : "file";

    return {
        category,
        title,
        creatorOrEvent,
        titleTokens: finalTitleTokens,
        extension,
        description: title,
        descriptionTokens: finalTitleTokens,
        place: category,
        persona: finalTitleTokens.length > 0 ? finalTitleTokens[0] : "",
        purpose: finalTitleTokens.length > 1 ? finalTitleTokens[1] : "",
        extras: finalTitleTokens.length > 2 ? finalTitleTokens.slice(2) : []
    };
}

/**
 * Assemble the final standardized filename from parsed components.
 * Format: <category>_<clear_full_word_title>[_<creator_or_event>]_<LANG>_<YYYY_MM_DD>.<extension>
 */
export function generatePlateName(
    parsed: ParsedFileName,
    dateInput: Date | string = new Date(),
    languageInput?: string
): string {
    const category = parsed.category || DEFAULT_CATEGORY;
    const title = (parsed.title && parsed.title.trim().length > 0) ? parsed.title.trim() : "file";
    const creator = parsed.creatorOrEvent ? `_${parsed.creatorOrEvent.trim()}` : "";
    const language = normalizeLanguageCode(languageInput || DEFAULT_LANGUAGE);
    const dateCode = generateDateCode(dateInput);

    const cleanExt = parsed.extension.trim().replace(/^\.+/, "").toLowerCase();
    const extension =
        cleanExt.length > 0
            ? cleanExt
            : FALLBACK_EXTENSION;

    return `${category}_${title}${creator}_${language}_${dateCode}.${extension}`;
}

/**
 * Universal filename generation function.
 * Accepts either:
 *  - string: raw free-text filename (e.g. "train ticket.pdf")
 *  - StructuredPlateInput: structured object
 *
 * Returns the deterministic standardized OpenPlate filename.
 */
export function generateFileName(
    input: string | StructuredPlateInput,
    options?: { date?: Date | string; language?: string }
): { generatedName: string; parsed: ParsedFileName } {
    let parsed: ParsedFileName;
    let effectiveDate: Date | string = options?.date ?? new Date();
    let effectiveLang: string = options?.language ?? DEFAULT_LANGUAGE;

    if (typeof input === "string") {
        parsed = parseFileName(input);
    } else {
        parsed = parseStructuredInput(input);
        if (input.date) {
            effectiveDate = input.date;
        }
        if (input.language) {
            effectiveLang = input.language;
        }
    }

    const generatedName = generatePlateName(parsed, effectiveDate, effectiveLang);

    return {
        generatedName,
        parsed
    };
}
