/**
 * OpenPlate Download Context Builder (Tasks 3.3, 3.5, 3.8 & Spec 3.0)
 *
 * Extracts permitted information from:
 * - Website domain
 * - Original filename
 * - Approved page metadata
 * - File extension
 * - User language preference (3-letter uppercase, e.g. ENG, TAM, KOR)
 * - Download date (YYYY_MM_DD)
 * - Document/media category (ticket, invoice, report, audio, image, video, document, archive, other)
 * - Custom naming preferences & per-site overrides (Task 3.8)
 *
 * Reuses the shared naming engine deterministically.
 */

import { DownloadContextInput, ExtractedDownloadContext } from "./types";
import { SiteDictionary, defaultSiteDictionary } from "../dictionary/siteDictionary";
import { defaultKeywordRules, KeywordMatchResult } from "../dictionary/keywordRules";
import {
  generateDateCode,
  generateFileName,
  generateTransformationTrace,
  tokenize,
  generateCode,
  DEFAULT_LANGUAGE,
  normalizeLanguageCode,
  detectCategory,
} from "../../../src/engine";
import { StructuredPlateInput } from "../../../src/engine/types";

export class DownloadContextBuilder {
  private dictionary: SiteDictionary;

  constructor(customDictionary?: SiteDictionary) {
    this.dictionary = customDictionary || defaultSiteDictionary;
  }

  /**
   * Sanitizes approved metadata to prevent PII or URL queries from polluting filenames.
   */
  private sanitizeMetadataText(text: string): string {
    if (!text || typeof text !== "string") return "";

    return text
      // Remove URLs
      .replace(/https?:\/\/[^\s]+/gi, "")
      // Remove email addresses
      .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, "")
      // Remove query parameters or fragments
      .replace(/[?&#][^\s]+/g, "")
      // Remove non-word characters except separators
      .replace(/[^a-zA-Z0-9\s._-]/g, " ")
      .trim();
  }

  /**
   * Extracts clean extension from raw filename or explicit override.
   */
  public extractExtension(rawFilename?: string, explicitExt?: string): string {
    if (explicitExt && typeof explicitExt === "string") {
      let ext = explicitExt.trim().toLowerCase();
      if (!ext.startsWith(".")) ext = "." + ext;
      if (/^\.[a-z0-9]{1,8}$/.test(ext)) {
        return ext;
      }
    }

    if (rawFilename && typeof rawFilename === "string") {
      const trimmed = rawFilename.trim();
      const lastDotIndex = trimmed.lastIndexOf(".");
      if (lastDotIndex > 0 && lastDotIndex < trimmed.length - 1) {
        const ext = trimmed.slice(lastDotIndex).toLowerCase();
        if (/^\.[a-z0-9]{1,8}$/.test(ext)) {
          return ext;
        }
      }
    }

    return "";
  }

  /**
   * Extracts base name without extension from filename.
   */
  private extractBaseName(rawFilename?: string): string {
    if (!rawFilename || typeof rawFilename !== "string") return "";
    const trimmed = rawFilename.trim();
    const lastDotIndex = trimmed.lastIndexOf(".");
    if (lastDotIndex > 0) {
      return trimmed.slice(0, lastDotIndex);
    }
    return trimmed;
  }

  /**
   * Builds the complete download context deterministically.
   */
  public buildContext(input: DownloadContextInput): ExtractedDownloadContext {
    let isCanonical = true;
    const prefs = input.preferences;
    const siteConfig = input.siteConfig;

    // 1. Resolve Site / Domain
    const effectiveDictionary = input.customSites
      ? new SiteDictionary(input.customSites)
      : this.dictionary;

    const domainCandidate = input.domain || input.url || "";
    const domainResolution = effectiveDictionary.resolve(domainCandidate);

    // 2. Extract and Sanitize Extension
    const extension = this.extractExtension(input.originalFilename, input.fileExtension);

    // 3. Extract Tokens from Filename and Approved Metadata
    const baseName = this.extractBaseName(input.originalFilename);
    let rawTokens = tokenize(baseName);

    // If base name had no usable tokens, check approved pageTitle
    if (rawTokens.length === 0 && input.pageTitle) {
      const cleanTitle = this.sanitizeMetadataText(input.pageTitle);
      rawTokens = tokenize(cleanTitle);
    }

    // Convert raw tokens to codes using Custom Abbreviations -> Keyword Rules -> Engine coding
    let keywordCategory: KeywordMatchResult | null = null;
    const codedTokens: string[] = [];

    for (const rawToken of rawTokens) {
      const lower = rawToken.toLowerCase();

      // Check user custom abbreviation preference (Task 3.8)
      if (prefs?.customAbbreviations && prefs.customAbbreviations[lower]) {
        codedTokens.push(prefs.customAbbreviations[lower]);
        isCanonical = false;
        continue;
      }

      // Check keyword categories (Task 3.5)
      const keywordMatch = defaultKeywordRules.match(lower);
      if (keywordMatch.matched) {
        if (!keywordCategory) {
          keywordCategory = keywordMatch;
        }
        codedTokens.push(keywordMatch.code);
        continue;
      }

      // Fallback: standard engine token coding (preserves full word)
      const code = generateCode(rawToken);
      if (code && code.length >= 1) {
        codedTokens.push(code);
      }
    }

    // 4. Determine Category
    const detected = detectCategory(codedTokens, extension, keywordCategory?.category !== "unknown" ? keywordCategory?.category : undefined);
    const category = detected.category;

    // 5. Title Formation
    const titleTokens = detected.remainingTokens.length > 0 ? detected.remainingTokens : ["file"];
    const title = titleTokens.join("_");

    // 6. User Language Preference (3-letter uppercase)
    let language = DEFAULT_LANGUAGE;
    const requestedLang = prefs?.language || input.userLanguage;
    if (requestedLang && typeof requestedLang === "string") {
      const norm = normalizeLanguageCode(requestedLang);
      language = norm;
      if (language !== DEFAULT_LANGUAGE) {
        isCanonical = false;
      }
    }
    if (prefs && prefs.includeLanguage === false) {
      language = "";
      isCanonical = false;
    }

    // 7. Download Date (YYYY_MM_DD)
    let date = generateDateCode(input.downloadDate || new Date());
    if (prefs?.dateFormat === "YYYYMMDD") {
      date = date.replace(/_/g, "");
      isCanonical = false;
    }
    if (prefs && prefs.includeDate === false) {
      date = "";
      isCanonical = false;
    }

    // 8. Assemble Structured Input for Engine
    const structuredInput: StructuredPlateInput = {
      category,
      title,
      description: title,
      language: language || undefined,
      date: date || undefined,
      extension: extension || undefined,
    };

    // 9. Generate Standardized Name and Transformation Trace
    let standardizedName: string;
    const cleanExtLocal = extension.replace(/^\.+/, "").toLowerCase();
    const extWithDot = cleanExtLocal ? `.${cleanExtLocal}` : ".nakf";

    if (isCanonical) {
      const { generatedName } = generateFileName(structuredInput, {
        date: input.downloadDate || new Date(),
        language: structuredInput.language,
      });
      standardizedName = generatedName;
    } else {
      // Assemble according to custom preferences
      const segments: string[] = [
        category,
        title,
        structuredInput.language,
        structuredInput.date,
      ].filter((s): s is string => typeof s === "string" && s.trim().length > 0);

      standardizedName = `${segments.join("_")}${extWithDot}`;
    }

    const trace = generateTransformationTrace(structuredInput);

    return {
      rawInput: input,
      domainResolution,
      structuredInput,
      standardizedName,
      trace,
      isCanonical,
      keywordCategory,
    };
  }
}

/** Global singleton instance */
export const defaultContextBuilder = new DownloadContextBuilder();
