/**
 * -----------------------------------------------------------------------------
 * Open Plate - Universal Naming Engine
 * -----------------------------------------------------------------------------
 * File: src/engine/decoder.ts
 *
 * Filename decoding logic.
 * Decodes a valid OpenPlate standardized filename into its structural components:
 * - category
 * - title
 * - creatorOrEvent (optional)
 * - language
 * - date (raw YYYY_MM_DD, year, month, day)
 * - extension
 *
 * Backward-compatible with Spec 2.0 / 1.0 history records.
 *
 * PURE TYPESCRIPT - NO Node.js, Express, or SQLite dependencies.
 * -----------------------------------------------------------------------------
 */

import { CATEGORIES, DEFAULT_CATEGORY, PlateCategory } from "./constants";
import { detectCategory } from "./rules";
import { DecodedPlateName } from "./types";

/**
 * Decode a standardized OpenPlate filename.
 *
 * Standard structure:
 * <category>_<clear_full_word_title>[_<creator_or_event>]_<LANG>_<YYYY>_<MM>_<DD>.<extension>
 *
 * Backward-compatible with legacy stored history formats.
 */
export function decodeFileName(filename: string): DecodedPlateName | null {
    if (typeof filename !== "string") {
        return null;
    }

    const trimmed = filename.trim();
    if (trimmed.length === 0) {
        return null;
    }

    // Split extension
    const lastDotIndex = trimmed.lastIndexOf(".");
    if (lastDotIndex <= 0) {
        return null;
    }

    const baseName = trimmed.slice(0, lastDotIndex);
    const rawExtension = trimmed.slice(lastDotIndex + 1);

    if (rawExtension.length === 0) {
        return null;
    }

    // Split by underscore
    const segments = baseName.split("_");

    // Minimum segments required:
    // [title/category, language, YYYY, MM, DD] = 5 segments minimum
    // Standard format has [category, title..., LANG, YYYY, MM, DD] = 6 segments
    if (segments.length < 5) {
        return null;
    }

    // Extract date from the last 3 segments: [..., YYYY, MM, DD]
    const yearStr = segments[segments.length - 3];
    const monthStr = segments[segments.length - 2];
    const dayStr = segments[segments.length - 1];

    if (!/^\d{4}$/.test(yearStr) || !/^\d{2}$/.test(monthStr) || !/^\d{2}$/.test(dayStr)) {
        return null;
    }

    const year = parseInt(yearStr, 10);
    const month = parseInt(monthStr, 10);
    const day = parseInt(dayStr, 10);

    // Basic date bounds
    if (month < 1 || month > 12 || day < 1 || day > 31) {
        return null;
    }

    const rawDate = `${yearStr}_${monthStr}_${dayStr}`;

    // Language segment is right before YYYY
    const language = segments[segments.length - 4];
    if (!language || !/^[a-z0-9]{2,8}$/i.test(language)) {
        return null;
    }

    // Segments before language
    const prefixSegments = segments.slice(0, segments.length - 4);
    if (prefixSegments.length < 1) {
        return null;
    }

    // Verify all prefix segments are non-empty alphanumeric codes
    for (const seg of prefixSegments) {
        if (!seg || !/^[a-z0-9]+$/i.test(seg)) {
            return null;
        }
    }

    let category: PlateCategory | string = DEFAULT_CATEGORY;
    let title = "";
    let creatorOrEvent: string | undefined;

    const firstSegLower = prefixSegments[0].toLowerCase();
    const isFirstSegCategory = CATEGORIES.includes(firstSegLower as PlateCategory);

    if (isFirstSegCategory && prefixSegments.length >= 2) {
        // Universal Spec 3.0 format: <category>_<titleTokens...>
        category = firstSegLower as PlateCategory;
        const titleTokens = prefixSegments.slice(1);
        title = titleTokens.join("_");
    } else if (isFirstSegCategory && prefixSegments.length === 1) {
        category = firstSegLower as PlateCategory;
        title = firstSegLower;
    } else {
        // Legacy Spec 1.0/2.0 format: detect category from tokens or default to document
        const detected = detectCategory(prefixSegments, rawExtension);
        category = detected.category;
        title = prefixSegments.join("_");
    }

    const titleTokens = title.split("_").filter(Boolean);

    return {
        category,
        title,
        creatorOrEvent,
        language: language.toUpperCase(),
        date: {
            raw: rawDate,
            year,
            month,
            day
        },
        extension: rawExtension.toLowerCase(),
        // Backward-compatible fields
        description: title,
        descriptionTokens: titleTokens,
        place: String(category),
        persona: titleTokens.length > 0 ? titleTokens[0] : "",
        purpose: titleTokens.length > 1 ? titleTokens[1] : undefined,
        extras: titleTokens.length > 2 ? titleTokens.slice(2) : []
    };
}
