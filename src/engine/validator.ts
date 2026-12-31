/**
 * -----------------------------------------------------------------------------
 * Open Plate - Universal Naming Engine
 * -----------------------------------------------------------------------------
 * File: src/engine/validator.ts
 *
 * Filename validation logic (Spec 3.0).
 * Validates names against the specification and returns precise, stable reasons
 * for invalid names.
 *
 * PURE TYPESCRIPT - NO Node.js, Express, or SQLite dependencies.
 * -----------------------------------------------------------------------------
 */

import { decodeFileName } from "./decoder";
import { ValidationResult } from "./types";

/**
 * Helper to check if a year is a leap year.
 */
export function isLeapYear(year: number): boolean {
    return (year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0);
}

/**
 * Helper to get max days in a specific month and year.
 */
export function getDaysInMonth(year: number, month: number): number {
    switch (month) {
        case 2:
            return isLeapYear(year) ? 29 : 28;
        case 4:
        case 6:
        case 9:
        case 11:
            return 30;
        default:
            return 31;
    }
}

/**
 * Validate a candidate standardized OpenPlate filename.
 *
 * Universal format:
 * <category>_<clear_full_word_title>[_<creator_or_event>]_<LANG>_<YYYY>_<MM>_<DD>.<extension>
 *
 * Returns precise and stable error reasons.
 */
export function validateOpenPlateName(filename: string): ValidationResult {
    const errors: string[] = [];

    if (typeof filename !== "string" || filename.trim().length === 0) {
        return {
            isValid: false,
            errors: ["Filename must be a non-empty string."]
        };
    }

    const trimmed = filename.trim();

    // Check prohibited characters
    if (/[<>:"/\\|?*\x00-\x1F\x7F]/.test(trimmed)) {
        errors.push("Filename contains prohibited characters.");
    }

    // Check for extension
    const lastDotIndex = trimmed.lastIndexOf(".");
    if (lastDotIndex <= 0 || lastDotIndex === trimmed.length - 1) {
        errors.push("Filename must have an extension preceded by a dot.");
    }

    const baseName = lastDotIndex > 0 ? trimmed.slice(0, lastDotIndex) : trimmed;
    const extension = lastDotIndex > 0 ? trimmed.slice(lastDotIndex + 1) : "";

    if (extension && !/^[a-z0-9]+$/i.test(extension)) {
        errors.push("Extension must be alphanumeric.");
    }

    const segments = baseName.split("_");

    if (segments.length < 5) {
        errors.push("Filename requires at least category/title, language, and date (YYYY_MM_DD) segments.");
    }

    // Check date segments from the end
    let year: number | undefined;
    let month: number | undefined;
    let day: number | undefined;

    if (segments.length >= 3) {
        const yearStr = segments[segments.length - 3];
        const monthStr = segments[segments.length - 2];
        const dayStr = segments[segments.length - 1];

        if (!/^\d{4}$/.test(yearStr)) {
            errors.push("Date year must be a 4-digit number.");
        } else {
            year = parseInt(yearStr, 10);
            if (year < 1900 || year > 2100) {
                errors.push("Date year out of supported range (1900-2100).");
            }
        }

        if (!/^\d{2}$/.test(monthStr)) {
            errors.push("Date month must be a 2-digit number (01-12).");
        } else {
            month = parseInt(monthStr, 10);
            if (month < 1 || month > 12) {
                errors.push("Date month must be between 01 and 12.");
            }
        }

        if (!/^\d{2}$/.test(dayStr)) {
            errors.push("Date day must be a 2-digit number (01-31).");
        } else {
            day = parseInt(dayStr, 10);
            if (day < 1 || day > 31) {
                errors.push("Date day must be between 01 and 31.");
            }
        }

        // Calendar boundary validation
        if (year !== undefined && month !== undefined && day !== undefined) {
            if (month >= 1 && month <= 12) {
                const maxDays = getDaysInMonth(year, month);
                if (day > maxDays) {
                    errors.push(`Day ${day} is invalid for month ${month} of year ${year} (month ${month} has only ${maxDays} days).`);
                }
            }
        }
    }

    // Language code validation
    if (segments.length >= 4) {
        const langSeg = segments[segments.length - 4];
        if (!langSeg || !/^[a-z0-9]{2,8}$/i.test(langSeg)) {
            errors.push("Language segment must be a valid language code (e.g. ENG, TAM, usen).");
        }
    }

    // Prefix segments (category, title)
    if (segments.length >= 5) {
        const prefixSegments = segments.slice(0, segments.length - 4);
        for (let i = 0; i < prefixSegments.length; i++) {
            const seg = prefixSegments[i];
            if (!seg || !/^[a-z0-9]+$/i.test(seg)) {
                errors.push(`Prefix segment '${seg}' must be alphanumeric.`);
            }
        }
    }

    const decoded = errors.length === 0 ? decodeFileName(trimmed) : null;

    return {
        isValid: errors.length === 0 && decoded !== null,
        errors,
        decoded: decoded || undefined
    };
}
