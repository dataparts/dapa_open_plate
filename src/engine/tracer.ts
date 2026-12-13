/**
 * -----------------------------------------------------------------------------
 * Open Plate - Universal Naming Engine
 * -----------------------------------------------------------------------------
 * File: src/engine/tracer.ts
 *
 * Transformation trace generator (Spec 3.0).
 * Produces an exact explanation of each output segment:
 * - category detection
 * - title tokens
 * - optional creator/event tokens
 * - language code
 * - date
 * - extension
 *
 * PURE TYPESCRIPT - NO Node.js, Express, or SQLite dependencies.
 * -----------------------------------------------------------------------------
 */

import { DEFAULT_CATEGORY, DEFAULT_LANGUAGE, FALLBACK_EXTENSION } from "./constants";
import { sanitizeWord, normalizeLanguageCode } from "./rules";
import { generateDateCode, generateFileName } from "./generator";
import { StructuredPlateInput, TraceStep, TransformationTrace } from "./types";

/**
 * Generate a complete, explainable transformation trace for any input.
 * Exactly reflects the generator's actual behavior.
 */
export function generateTransformationTrace(
    input: string | StructuredPlateInput,
    options?: { date?: Date | string; language?: string }
): TransformationTrace {
    const { generatedName, parsed } = generateFileName(input, options);
    const steps: TraceStep[] = [];

    // Step 1: Category
    const category = parsed.category || DEFAULT_CATEGORY;
    steps.push({
        outputSegment: String(category),
        appliedRule: "category_explicit",
        explanation: `Standardized category '${category}'.`
    });

    // Step 2: Title Tokens
    for (const token of parsed.titleTokens) {
        const clean = sanitizeWord(token);
        steps.push({
            outputSegment: clean,
            sourceToken: token,
            appliedRule: "full_word",
            explanation: `Preserved meaningful title word '${clean}' in full.`
        });
    }

    // Step 3: Optional Creator/Event
    if (parsed.creatorOrEvent) {
        steps.push({
            outputSegment: parsed.creatorOrEvent,
            sourceToken: parsed.creatorOrEvent,
            appliedRule: "creator_or_event",
            explanation: `Included creator or event '${parsed.creatorOrEvent}'.`
        });
    }

    // Step 4: Language
    const effectiveLang = (typeof input === "object" && input.language)
        ? input.language
        : (options?.language || DEFAULT_LANGUAGE);
    const normalizedLang = normalizeLanguageCode(effectiveLang);

    steps.push({
        outputSegment: normalizedLang,
        sourceToken: effectiveLang,
        appliedRule: normalizedLang === DEFAULT_LANGUAGE ? "language_default" : "language_normalized",
        explanation: `Language identifier set to '${normalizedLang}' before the date.`
    });

    // Step 5: Date
    const effectiveDate = (typeof input === "object" && input.date)
        ? input.date
        : (options?.date || new Date());
    const dateCode = generateDateCode(effectiveDate);

    steps.push({
        outputSegment: dateCode,
        appliedRule: "date_format",
        explanation: `Standardized date code '${dateCode}' (YYYY_MM_DD).`
    });

    // Step 6: Extension
    const extension = parsed.extension ? parsed.extension.toLowerCase() : FALLBACK_EXTENSION;
    steps.push({
        outputSegment: extension,
        appliedRule: parsed.extension ? "extension_preserved" : "extension_fallback",
        explanation: parsed.extension
            ? `Original file extension preserved in lowercase as '.${extension}'.`
            : `Missing file extension replaced with standard fallback '.${FALLBACK_EXTENSION}'.`
    });

    return {
        input,
        standardizedName: generatedName,
        generatedName,
        steps
    };
}
