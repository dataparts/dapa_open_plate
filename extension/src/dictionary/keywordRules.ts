/**
 * OpenPlate Keyword Rules (Task 3.5 & Spec 3.0)
 *
 * Recognizes common document categories from filenames and metadata tokens
 * matching the documented project category list:
 * ticket, invoice, report, audio, image, video, document, archive, other.
 */

import { sanitizeWord } from "../../../src/engine/rules";
import { PlateCategory, CATEGORIES } from "../../../src/engine/constants";

export type DocumentCategory = PlateCategory;

export interface KeywordMatchResult {
  /** Matched document category or 'unknown' */
  category: DocumentCategory | "unknown";
  /** Standardized full-word code */
  code: string;
  /** Whether the match was recognized by keyword dictionary or fallback */
  matched: boolean;
  /** Matched keyword or original word */
  keyword: string;
}

/**
 * Keyword-to-Category and Code Mapping Dictionary.
 * Maps synonyms and plurals to canonical categories and full words.
 */
export const CATEGORY_KEYWORDS: Record<string, { category: DocumentCategory; code: string }> = {
  // Invoice
  invoice: { category: "invoice", code: "invoice" },
  invoices: { category: "invoice", code: "invoice" },
  bill: { category: "invoice", code: "bill" },
  bills: { category: "invoice", code: "bill" },
  receipt: { category: "invoice", code: "receipt" },
  receipts: { category: "invoice", code: "receipt" },

  // Ticket
  ticket: { category: "ticket", code: "ticket" },
  tickets: { category: "ticket", code: "ticket" },
  boarding: { category: "ticket", code: "boarding" },
  boardingpass: { category: "ticket", code: "ticket" },
  pass: { category: "ticket", code: "pass" },
  passes: { category: "ticket", code: "pass" },
  train: { category: "ticket", code: "train" },
  flight: { category: "ticket", code: "flight" },
  bus: { category: "ticket", code: "bus" },

  // Report
  report: { category: "report", code: "report" },
  reports: { category: "report", code: "report" },
  statement: { category: "report", code: "statement" },
  statements: { category: "report", code: "statement" },
  bankstatement: { category: "report", code: "statement" },
  summary: { category: "report", code: "summary" },
  analysis: { category: "report", code: "analysis" },

  // Audio
  audio: { category: "audio", code: "audio" },
  song: { category: "audio", code: "song" },
  music: { category: "audio", code: "music" },
  podcast: { category: "audio", code: "podcast" },
  recording: { category: "audio", code: "recording" },

  // Image
  image: { category: "image", code: "image" },
  images: { category: "image", code: "image" },
  photo: { category: "image", code: "photo" },
  photos: { category: "image", code: "photo" },
  picture: { category: "image", code: "picture" },
  pictures: { category: "image", code: "picture" },
  screenshot: { category: "image", code: "screenshot" },
  screenshots: { category: "image", code: "screenshot" },
  scan: { category: "image", code: "scan" },
  scans: { category: "image", code: "scan" },

  // Video
  video: { category: "video", code: "video" },
  videos: { category: "video", code: "video" },
  movie: { category: "video", code: "movie" },
  clip: { category: "video", code: "clip" },

  // Archive
  archive: { category: "archive", code: "archive" },
  bundle: { category: "archive", code: "bundle" },

  // Document
  document: { category: "document", code: "document" },
  documents: { category: "document", code: "document" },
  doc: { category: "document", code: "document" },
  docs: { category: "document", code: "document" },
  file: { category: "document", code: "file" },
  files: { category: "document", code: "file" },
  contract: { category: "document", code: "contract" },
  agreement: { category: "document", code: "agreement" },
  certificate: { category: "document", code: "certificate" },
  cert: { category: "document", code: "certificate" },
  license: { category: "document", code: "license" },
};

export class KeywordRulesEngine {
  /**
   * Matches a token against the keyword dictionary.
   */
  public match(rawWord: string): KeywordMatchResult {
    const cleaned = sanitizeWord(rawWord);
    if (!cleaned) {
      return {
        category: "unknown",
        code: "document",
        matched: false,
        keyword: rawWord,
      };
    }

    if (CATEGORY_KEYWORDS[cleaned]) {
      const match = CATEGORY_KEYWORDS[cleaned];
      return {
        category: match.category,
        code: match.code,
        matched: true,
        keyword: cleaned,
      };
    }

    // Safe fallback behavior: preserve full word
    return {
      category: "unknown",
      code: cleaned,
      matched: false,
      keyword: cleaned,
    };
  }

  /**
   * Scans a list of tokens and identifies the first matching category.
   */
  public findCategoryInTokens(tokens: string[]): KeywordMatchResult | null {
    for (const token of tokens) {
      const res = this.match(token);
      if (res.matched) {
        return res;
      }
    }
    return null;
  }
}

export const defaultKeywordRules = new KeywordRulesEngine();
