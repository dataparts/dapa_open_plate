/**
 * -----------------------------------------------------------------------------
 * Open Plate - Universal Naming Engine
 * -----------------------------------------------------------------------------
 * File: src/engine/rules.ts
 *
 * Tokenization, sanitization, abbreviation, language normalization,
 * and category detection rules.
 *
 * PURE TYPESCRIPT - NO Node.js, Express, or SQLite dependencies.
 * -----------------------------------------------------------------------------
 */

import {
    BRAND_OVERRIDES,
    CATEGORIES,
    DEFAULT_CATEGORY,
    DEFAULT_LANGUAGE,
    EXTENSION_CATEGORY_MAP,
    FALLBACK_CATEGORY,
    INVALID_FILENAME_CHARS,
    KEYWORD_CATEGORY_MAP,
    LANGUAGE_MAP_3,
    MAX_FILE_NAME_LENGTH,
    PlateCategory,
    STOP_WORDS,
    UNKNOWN_LANGUAGE,
    WINDOWS_RESERVED_NAME
} from "./constants";

/**
 * Remove non-alphanumeric characters and lowercase.
 */
export function sanitizeWord(word: string): string {
    return word
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "");
}

/**
 * Consonant reduction fallback per SPEC.md:
 * - If length <= 4: keep as-is.
 * - Otherwise: keep the first letter, remove vowels (aeiou) from remainder.
 * - If result length >= 4: take the first 4 characters.
 * - Otherwise: return the reduced result.
 */
export function consonantReduce(word: string): string {
    if (word.length <= 4) {
        return word;
    }

    const first = word[0];
    const consonants = word
        .slice(1)
        .replace(/[aeiou]/g, "");

    const reduced = first + consonants;

    if (reduced.length >= 4) {
        return reduced.substring(0, 4);
    }

    return reduced;
}

/**
 * Convert a token into a standardized code using:
 * 1. Sanitization (lowercase, strip non-alphanumeric)
 * 2. Explicit overrides if defined
 * 3. Preserve full word (no consonant reduction or shortening)
 */
export function generateCode(word: string): string {
    const cleaned = sanitizeWord(word);

    if (!cleaned) {
        return "";
    }

    if (BRAND_OVERRIDES[cleaned]) {
        return BRAND_OVERRIDES[cleaned];
    }

    return cleaned;
}

/**
 * Convert a raw filename string or phrase into cleaned tokens,
 * stripping stop words.
 */
export function tokenize(rawFileName: string): string[] {
    return rawFileName
        .toLowerCase()
        .split(/[\s._\-()]+/)
        .map(token => token.trim())
        .filter(Boolean)
        .filter(token => !STOP_WORDS.has(token));
}

/**
 * Normalize language code to a standard 3-letter uppercase representation (e.g. 'ENG', 'TAM', 'KOR').
 * Defaults to DEFAULT_LANGUAGE ('ENG') if omitted or empty.
 */
export function normalizeLanguageCode(language?: string): string {
    if (!language || typeof language !== "string") {
        return DEFAULT_LANGUAGE;
    }

    const trimmed = language.trim();
    if (!trimmed) {
        return DEFAULT_LANGUAGE;
    }

    const cleaned = trimmed.toLowerCase();

    // Check direct mapping dictionary (e.g. 'en', 'eng', 'usen' -> 'ENG')
    if (LANGUAGE_MAP_3[cleaned]) {
        return LANGUAGE_MAP_3[cleaned];
    }

    // Check if it's already a valid 3-letter code
    if (/^[a-zA-Z]{3}$/.test(trimmed)) {
        return trimmed.toUpperCase();
    }

    // Check 2-letter codes or unrecognized
    if (/^[a-zA-Z]{2}$/.test(trimmed)) {
        return trimmed.toUpperCase() + "X";
    }

    return UNKNOWN_LANGUAGE;
}

export interface CategoryDetectionResult {
    category: PlateCategory;
    remainingTokens: string[];
    appliedRule: "category_explicit" | "category_keyword" | "category_extension" | "category_fallback";
    detectedFromToken?: string;
}

/**
 * Detects category reliably from:
 * 1. Explicit user/caller category input
 * 2. Filename tokens matched against documented category keywords
 * 3. File extension mapped to media/document categories
 * 4. Deterministic fallback category ('document' or 'other')
 */
export function detectCategory(
    tokens: string[],
    extension: string,
    explicitCategory?: string
): CategoryDetectionResult {
    // 1. Explicit Category
    if (explicitCategory && typeof explicitCategory === "string") {
        const cleaned = explicitCategory.trim().toLowerCase() as PlateCategory;
        if (CATEGORIES.includes(cleaned)) {
            // Only remove tokens that exactly equal the category name itself
            // (e.g. remove 'ticket' from ['train', 'ticket'], keep 'train').
            const remaining = tokens.filter(t => t.toLowerCase() !== cleaned);

            return {
                category: cleaned,
                remainingTokens: remaining.length > 0 ? remaining : tokens,
                appliedRule: "category_explicit"
            };
        }
    }

    const cleanExt = extension.trim().replace(/^\.+/, "").toLowerCase();

    // 2. Keyword detection in tokens
    if (tokens.length > 0) {
        // Look for exact category name or keyword match
        let matchedIndex = -1;
        let matchedCategory: PlateCategory | null = null;
        let matchedToken = "";

        // First pass: exact category match in tokens (e.g. 'ticket', 'invoice', 'audio')
        for (let i = 0; i < tokens.length; i++) {
            const token = tokens[i].toLowerCase();
            if (CATEGORIES.includes(token as PlateCategory)) {
                matchedIndex = i;
                matchedCategory = token as PlateCategory;
                matchedToken = token;
                break;
            }
        }

        // Second pass: keyword map match (e.g. 'boarding', 'bill', 'receipt', 'statement')
        if (!matchedCategory) {
            for (let i = 0; i < tokens.length; i++) {
                const token = tokens[i].toLowerCase();
                if (KEYWORD_CATEGORY_MAP[token]) {
                    matchedIndex = i;
                    matchedCategory = KEYWORD_CATEGORY_MAP[token];
                    matchedToken = token;
                    break;
                }
            }
        }

        if (matchedCategory) {
            // If the matched keyword was the ONLY token, keep it in remainingTokens so title is not empty
            const remaining = tokens.length === 1
                ? [...tokens]
                : tokens.filter((_, idx) => idx !== matchedIndex);

            return {
                category: matchedCategory,
                remainingTokens: remaining,
                appliedRule: "category_keyword",
                detectedFromToken: matchedToken
            };
        }
    }

    // 3. Extension mapping (audio, image, video, archive)
    if (cleanExt && EXTENSION_CATEGORY_MAP[cleanExt]) {
        return {
            category: EXTENSION_CATEGORY_MAP[cleanExt],
            remainingTokens: tokens,
            appliedRule: "category_extension"
        };
    }

    // 4. Deterministic Fallback: document for typical docs/empty, other otherwise
    const fallbackCategory: PlateCategory = (!cleanExt || cleanExt === "pdf" || cleanExt === "txt" || cleanExt === "doc" || cleanExt === "docx")
        ? DEFAULT_CATEGORY
        : FALLBACK_CATEGORY;

    return {
        category: fallbackCategory,
        remainingTokens: tokens,
        appliedRule: "category_fallback"
    };
}

/**
 * Validate raw filename input according to SPEC.md and project validation rules.
 */
export function validateFileNameInput(input: unknown): string {
    if (typeof input !== "string") {
        throw new Error("Filename must be a string");
    }

    if (input.length === 0 || input.trim().length === 0) {
        throw new Error("fileName is required");
    }

    if (input !== input.trim()) {
        throw new Error("fileName is invalid");
    }

    if (input.endsWith(".")) {
        throw new Error("fileName is invalid");
    }

    if (input.length > MAX_FILE_NAME_LENGTH) {
        throw new Error("fileName is too long");
    }

    if (input === "." || input === "..") {
        throw new Error("fileName is invalid");
    }

    if (/[/\\]/.test(input)) {
        throw new Error("fileName is invalid");
    }

    if (INVALID_FILENAME_CHARS.test(input)) {
        throw new Error("fileName is invalid");
    }

    const dotIndex = input.indexOf(".");
    const baseName = dotIndex >= 0 ? input.substring(0, dotIndex) : input;
    if (WINDOWS_RESERVED_NAME.test(baseName)) {
        throw new Error("fileName is invalid");
    }

    // Normalize to NFC
    return input.normalize("NFC");
}
