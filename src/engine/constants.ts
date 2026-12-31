/**
 * -----------------------------------------------------------------------------
 * Open Plate - Universal Naming Engine
 * -----------------------------------------------------------------------------
 * File: src/engine/constants.ts
 *
 * Authoritative constants, categories, stop-words, and language codes per SPEC.md.
 *
 * PURE TYPESCRIPT - NO Node.js, Express, or SQLite dependencies.
 * -----------------------------------------------------------------------------
 */

export const SPEC_VERSION = "3.0";

export const MAX_FILE_NAME_LENGTH = 255;

/**
 * Standard 3-letter uppercase default language code (ISO 639-2/3)
 */
export const DEFAULT_LANGUAGE = "ENG";

/**
 * Explicit 3-letter code for undetermined / unknown language
 */
export const UNKNOWN_LANGUAGE = "UND";

/**
 * Fallback extension when none is provided or detectable
 */
export const FALLBACK_EXTENSION = "nakf";

export const INVALID_FILENAME_CHARS = /[<>:"/\\|?*\x00-\x1F\x7F]/;

export const WINDOWS_RESERVED_NAME = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;

/**
 * Small, documented category list per SPEC.md
 */
export const CATEGORIES = [
    "ticket",
    "invoice",
    "report",
    "audio",
    "image",
    "video",
    "document",
    "archive",
    "other"
] as const;

export type PlateCategory = typeof CATEGORIES[number];

export const DEFAULT_CATEGORY: PlateCategory = "document";
export const FALLBACK_CATEGORY: PlateCategory = "other";

/**
 * Common file extensions mapped deterministically to default categories.
 */
export const EXTENSION_CATEGORY_MAP: Record<string, PlateCategory> = {
    // Audio
    mp3: "audio",
    wav: "audio",
    flac: "audio",
    aac: "audio",
    ogg: "audio",
    m4a: "audio",
    wma: "audio",
    opus: "audio",
    // Image
    jpg: "image",
    jpeg: "image",
    png: "image",
    gif: "image",
    svg: "image",
    webp: "image",
    bmp: "image",
    tiff: "image",
    ico: "image",
    // Video
    mp4: "video",
    mov: "video",
    avi: "video",
    mkv: "video",
    webm: "video",
    wmv: "video",
    flv: "video",
    m4v: "video",
    // Archive
    zip: "archive",
    tar: "archive",
    gz: "archive",
    rar: "archive",
    "7z": "archive",
    bz2: "archive",
    xz: "archive",
    // Document
    pdf: "document",
    doc: "document",
    docx: "document",
    txt: "document",
    rtf: "document",
    odt: "document",
    csv: "document",
    xlsx: "document",
    xls: "document",
    ppt: "document",
    pptx: "document",
};

/**
 * Keywords mapped to categories.
 */
export const KEYWORD_CATEGORY_MAP: Record<string, PlateCategory> = {
    // Ticket
    ticket: "ticket",
    tickets: "ticket",
    boarding: "ticket",
    boardingpass: "ticket",
    pass: "ticket",
    passes: "ticket",
    train: "ticket", // if combined with ticket, handled by token detection
    flight: "ticket",
    bus: "ticket",
    // Invoice
    invoice: "invoice",
    invoices: "invoice",
    bill: "invoice",
    bills: "invoice",
    receipt: "invoice",
    receipts: "invoice",
    // Report
    report: "report",
    reports: "report",
    statement: "report",
    statements: "report",
    summary: "report",
    analysis: "report",
    // Audio
    audio: "audio",
    song: "audio",
    music: "audio",
    podcast: "audio",
    recording: "audio",
    track: "audio",
    // Image
    image: "image",
    images: "image",
    photo: "image",
    photos: "image",
    picture: "image",
    pictures: "image",
    screenshot: "image",
    screenshots: "image",
    scan: "image",
    scans: "image",
    // Video
    video: "video",
    videos: "video",
    movie: "video",
    clip: "video",
    footage: "video",
    // Archive
    archive: "archive",
    bundle: "archive",
    // Document
    document: "document",
    documents: "document",
    doc: "document",
    docs: "document",
    contract: "document",
    agreement: "document",
    paper: "document",
};

/**
 * Standard 3-letter uppercase language codes mapping.
 * Maps 2-letter, 3-letter, or legacy codes to canonical 3-letter uppercase.
 */
export const LANGUAGE_MAP_3: Record<string, string> = {
    en: "ENG",
    eng: "ENG",
    usen: "ENG",
    english: "ENG",
    ta: "TAM",
    tam: "TAM",
    tamil: "TAM",
    ko: "KOR",
    kor: "KOR",
    korean: "KOR",
    es: "SPA",
    spa: "SPA",
    spanish: "SPA",
    fr: "FRA",
    fra: "FRA",
    fre: "FRA",
    french: "FRA",
    de: "DEU",
    deu: "DEU",
    ger: "DEU",
    german: "DEU",
    hi: "HIN",
    hin: "HIN",
    hindi: "HIN",
    ja: "JPN",
    jpn: "JPN",
    japanese: "JPN",
    zh: "CHI",
    zho: "CHI",
    chi: "CHI",
    chinese: "CHI",
    it: "ITA",
    ita: "ITA",
    italian: "ITA",
    pt: "POR",
    por: "POR",
    portuguese: "POR",
    ru: "RUS",
    rus: "RUS",
    russian: "RUS",
    ar: "ARA",
    ara: "ARA",
    arabic: "ARA",
    und: "UND",
    unknown: "UND",
};

/**
 * Minimal stop words per SPEC.md:
 * - the, a, an, of, to, for, and, in, on, at, by, with, from
 */
export const STOP_WORDS = new Set<string>([
    "the",
    "a",
    "an",
    "of",
    "to",
    "for",
    "and",
    "in",
    "on",
    "at",
    "by",
    "with",
    "from"
]);

/**
 * Explicit brand/term overrides.
 * In accordance with the updated naming specification, ordinary descriptive words
 * are preserved in full (no abbreviation or shortening).
 */
export const BRAND_OVERRIDES: Record<string, string> = {};
