/**
 * -----------------------------------------------------------------------------
 * Open Plate - Universal File Naming API
 * -----------------------------------------------------------------------------
 * File: src/nameParser.ts
 *
 * Re-exports naming engine logic from src/engine to maintain 100% backward
 * compatibility with existing backend imports and callers.
 * -----------------------------------------------------------------------------
 */

export {
    MAX_FILE_NAME_LENGTH,
    STOP_WORDS,
    BRAND_OVERRIDES
} from "./engine/constants";

export {
    sanitizeWord,
    consonantReduce,
    generateCode,
    tokenize,
    validateFileNameInput
} from "./engine/rules";

export {
    ParsedFileName,
    StructuredPlateInput
} from "./engine/types";

export {
    parseFileName,
    parseStructuredInput
} from "./engine/generator";
