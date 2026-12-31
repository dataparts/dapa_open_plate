/**
 * -----------------------------------------------------------------------------
 * Open Plate - Universal Naming Engine
 * -----------------------------------------------------------------------------
 * File: src/engine/types.ts
 *
 * Defines core types and interfaces for the universal naming engine:
 *  - Structured input components
 *  - Parsed token components
 *  - Decoded filename components
 *  - Validation results
 *  - Transformation traces
 *
 * PURE TYPESCRIPT - NO Node.js, Express, or SQLite dependencies.
 * Safe for backend, browser, and WebExtensions runtime environments.
 * -----------------------------------------------------------------------------
 */

import { PlateCategory } from "./constants";

/**
 * Structured input interface for the OpenPlate naming standard.
 *
 * Supported components per universal format:
 * <category>_<clear_full_word_title>[_<creator_or_event>]_<LANG>_<YYYY_MM_DD>.<extension>
 *
 * - category: Document/media category (e.g., 'ticket', 'invoice', 'report', 'audio', 'image', 'video', 'document', 'archive', 'other')
 * - title: Primary full-word title/description (e.g., 'train', 'acme', 'natesha_kauthuvam')
 * - creatorOrEvent: Optional creator or event (e.g., 'soundarya_sriram_margazhi_festival')
 * - language: 3-letter uppercase language identifier (defaults to 'ENG' if omitted)
 * - date: Date component as a Date object or ISO string (e.g., '2026-11-24' or '2026_11_24')
 * - extension: File extension (e.g., 'pdf', 'mp3', or ''/undefined for fallback)
 *
 * Backward-compatibility fields:
 * - description: Alias for title / full descriptive words
 * - place, persona, purpose, extra: Retained for backward compatibility
 */
export interface StructuredPlateInput {
    category?: PlateCategory | string;
    title?: string;
    creatorOrEvent?: string;
    description?: string;
    place?: string;
    persona?: string;
    purpose?: string;
    extra?: string | string[];
    language?: string;
    date?: Date | string;
    extension?: string;
}

/**
 * Parsed components resulting from tokenization of a filename into category, title, and optional creator/event.
 */
export interface ParsedFileName {
    category: PlateCategory | string;
    title: string;
    creatorOrEvent?: string;
    titleTokens: string[];
    extension: string;

    // Backward-compatibility aliases
    description: string;
    descriptionTokens: string[];
    place: string;
    persona: string;
    purpose: string;
    extras: string[];
}

/**
 * Decoded components from a valid OpenPlate standardized filename.
 *
 * Standard format:
 * <category>_<clear_full_word_title>[_<creator_or_event>]_<LANG>_<YYYY_MM_DD>.<extension>
 */
export interface DecodedPlateName {
    category: PlateCategory | string;
    title: string;
    creatorOrEvent?: string;
    language: string;
    date: {
        raw: string;   // 'YYYY_MM_DD'
        year: number;  // YYYY
        month: number; // 1-12
        day: number;   // 1-31
    };
    extension: string;

    // Backward-compatibility aliases
    description?: string;
    descriptionTokens?: string[];
    place?: string;
    persona?: string;
    purpose?: string;
    extras?: string[];
}

/**
 * Validation result for an OpenPlate filename.
 */
export interface ValidationResult {
    isValid: boolean;
    errors: string[];
    decoded?: DecodedPlateName;
}

/**
 * Transformation trace step for an individual output segment.
 */
export interface TraceStep {
    outputSegment: string;
    sourceToken?: string;
    appliedRule:
        | "category_explicit"
        | "category_keyword"
        | "category_extension"
        | "category_fallback"
        | "full_word"
        | "creator_or_event"
        | "override"
        | "short_token"
        | "consonant_reduction"
        | "language_default"
        | "language_normalized"
        | "date_format"
        | "extension_preserved"
        | "extension_fallback";
    explanation: string;
}

/**
 * Complete transformation trace explaining the generation of an OpenPlate filename.
 */
export interface TransformationTrace {
    input: string | StructuredPlateInput;
    standardizedName: string;
    generatedName: string;
    steps: TraceStep[];
}
