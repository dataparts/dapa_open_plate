import { randomUUID } from "crypto";
import {
    ParsedFileName,
    StructuredPlateInput,
    generateDateCode,
    generatePlateName,
    generateFileName,
    parseFileName,
    parseStructuredInput
} from "./engine";

/**
 * Represents a generated Open Plate record.
 */
export interface PlateRecord {
    id: string;
    rawName: string;
    generatedName: string;
    parsed: ParsedFileName;
}

// Re-export pure generator functions for backward compatibility
export {
    generateDateCode,
    generatePlateName,
    generateFileName,
    parseStructuredInput
};

/**
 * Complete Open Plate workflow.
 *
 * Raw filename or structured input
 * ↓
 * Generate standardized filename
 * ↓
 * Generate UUID (Node crypto)
 * ↓
 * Return record
 */
export function createPlate(
    rawFileNameOrInput: string | StructuredPlateInput,
    date: Date = new Date()
): PlateRecord {
    const rawName = typeof rawFileNameOrInput === "string"
        ? rawFileNameOrInput
        : JSON.stringify(rawFileNameOrInput);

    const { generatedName, parsed } = generateFileName(rawFileNameOrInput, { date });

    return {
        id: randomUUID(),
        rawName,
        generatedName,
        parsed
    };
}
