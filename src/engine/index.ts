/**
 * -----------------------------------------------------------------------------
 * Open Plate - Universal Naming Engine
 * -----------------------------------------------------------------------------
 * File: src/engine/index.ts
 *
 * Single entrypoint for the OpenPlate pure TypeScript naming engine.
 *
 * PURE TYPESCRIPT:
 *  - Independent of Express, SQLite, and Node-only APIs.
 *  - Compatible with Node.js, modern browsers, and browser extensions (Manifest V3).
 * -----------------------------------------------------------------------------
 */

export * from "./types";
export * from "./constants";
export * from "./rules";
export * from "./generator";
export * from "./decoder";
export * from "./validator";
export * from "./tracer";
