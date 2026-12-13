/**
 * Tests for OpenPlate Keyword Rules (Task 3.5) - Spec 3.0 Full-Word Rules
 */

import { defaultKeywordRules, KeywordRulesEngine } from "../extension/src/dictionary/keywordRules";
import { DownloadContextBuilder } from "../extension/src/context/contextBuilder";

describe("Phase 3, Task 3.5 — Keyword Rules (Full-Word Rules)", () => {
  let engine: KeywordRulesEngine;
  let builder: DownloadContextBuilder;

  beforeEach(() => {
    engine = new KeywordRulesEngine();
    builder = new DownloadContextBuilder();
  });

  describe("Recognised Common Document Categories", () => {
    test("recognizes Invoice category and synonyms with full words", () => {
      expect(engine.match("invoice")).toEqual({
        category: "invoice",
        code: "invoice",
        matched: true,
        keyword: "invoice",
      });
      expect(engine.match("invoices").code).toBe("invoice");
      expect(engine.match("bill").code).toBe("bill");
      expect(engine.match("receipt").code).toBe("receipt");
    });

    test("recognizes Ticket category and synonyms with full words", () => {
      expect(engine.match("ticket")).toEqual({
        category: "ticket",
        code: "ticket",
        matched: true,
        keyword: "ticket",
      });
      expect(engine.match("tickets").code).toBe("ticket");
      expect(engine.match("boarding").code).toBe("boarding");
      expect(engine.match("pass").code).toBe("pass");
    });

    test("recognizes Statement category and synonyms with full words", () => {
      expect(engine.match("statement")).toEqual({
        category: "report",
        code: "statement",
        matched: true,
        keyword: "statement",
      });
      expect(engine.match("statements").code).toBe("statement");
      expect(engine.match("bankstatement").code).toBe("statement");
    });

    test("recognizes Report category and synonyms with full words", () => {
      expect(engine.match("report")).toEqual({
        category: "report",
        code: "report",
        matched: true,
        keyword: "report",
      });
      expect(engine.match("reports").code).toBe("report");
      expect(engine.match("summary").code).toBe("summary");
      expect(engine.match("analysis").code).toBe("analysis");
    });

    test("recognizes Certificate/license as document category with full words", () => {
      // 'certificate' and 'license' are not standalone CATEGORIES in Spec 3.0;
      // they map through keyword rules as matched keywords under their codes.
      const certMatch = engine.match("certificate");
      expect(certMatch.matched).toBe(true);
      expect(certMatch.code).toBe("certificate");

      const licenseMatch = engine.match("license");
      expect(licenseMatch.matched).toBe(true);
      expect(licenseMatch.code).toBe("license");
    });

    test("recognizes Image category and synonyms with full words", () => {
      expect(engine.match("image")).toEqual({
        category: "image",
        code: "image",
        matched: true,
        keyword: "image",
      });
      expect(engine.match("photo").code).toBe("photo");
      expect(engine.match("picture").code).toBe("picture");
      expect(engine.match("screenshot").code).toBe("screenshot");
      expect(engine.match("scan").code).toBe("scan");
    });

    test("recognizes Document category and synonyms with full words", () => {
      expect(engine.match("document")).toEqual({
        category: "document",
        code: "document",
        matched: true,
        keyword: "document",
      });
      expect(engine.match("doc").code).toBe("document");
      expect(engine.match("file").code).toBe("file");
    });
  });

  describe("Unknown Cases Use Safe Fallback Behaviour", () => {
    test("preserves full words for unknown tokens", () => {
      const unknown = engine.match("quarterly");
      expect(unknown.matched).toBe(false);
      expect(unknown.category).toBe("unknown");
      expect(unknown.code).toBe("quarterly");

      const shortWord = engine.match("plan");
      expect(shortWord.matched).toBe(false);
      expect(shortWord.code).toBe("plan");
    });

    test("handles empty and non-alphanumeric input safely", () => {
      expect(engine.match("").code).toBe("document");
      expect(engine.match("---").code).toBe("document");
    });
  });

  describe("Integration with DownloadContextBuilder", () => {
    test("extracts keyword category from filename into context without separate place prefix", () => {
      const res = builder.buildContext({
        url: "https://google.com",
        originalFilename: "invoice_october.pdf",
        downloadDate: "2026-10-23",
      });

      expect(res.keywordCategory).toBeDefined();
      expect(res.keywordCategory?.category).toBe("invoice");
      // After category detection, 'invoice' is removed from title tokens; title = 'october'
      expect(res.standardizedName).toBe("invoice_october_ENG_2026_10_23.pdf");
    });
  });
});
