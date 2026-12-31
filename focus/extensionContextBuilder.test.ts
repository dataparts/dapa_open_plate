/**
 * Tests for Download Context Builder (Task 3.3) - Spec 3.0 Full-Word Rules
 */

import { DownloadContextBuilder } from "../extension/src/context/contextBuilder";
import { SiteDictionary } from "../extension/src/dictionary/siteDictionary";

describe("Phase 3, Task 3.3 — Download Context Builder (Full-Word Rules)", () => {
  let builder: DownloadContextBuilder;

  beforeEach(() => {
    builder = new DownloadContextBuilder();
  });

  test("canonical example: train ticket.pdf -> ticket_train_ENG_2026_11_24.pdf", () => {
    const result = builder.buildContext({
      url: "https://booking.com/tickets",
      originalFilename: "train ticket.pdf",
      downloadDate: "2026-11-24",
      userLanguage: "usen",
    });

    expect(result.structuredInput.description).toBe("train");
    expect(result.structuredInput.language).toBe("ENG");
    expect(result.structuredInput.date).toBe("2026_11_24");
    expect(result.structuredInput.extension).toBe(".pdf");
    expect(result.standardizedName).toBe("ticket_train_ENG_2026_11_24.pdf");
  });

  test("extracts context from canonical example: google chrome passwords.csv", () => {
    const result = builder.buildContext({
      url: "https://google.com/export",
      originalFilename: "google chrome passwords.csv",
      downloadDate: "2026-10-23",
      userLanguage: "usen",
    });

    expect(result.structuredInput.description).toBe("google_chrome_passwords");
    expect(result.structuredInput.language).toBe("ENG");
    expect(result.structuredInput.date).toBe("2026_10_23");
    expect(result.standardizedName).toBe("document_google_chrome_passwords_ENG_2026_10_23.csv");
  });

  test("preserves file extensions and falls back to .nakf when missing", () => {
    const pdfRes = builder.buildContext({
      url: "https://chase.com",
      originalFilename: "monthly_statement.pdf",
      downloadDate: "2026-05-15",
    });
    expect(pdfRes.standardizedName.endsWith(".pdf")).toBe(true);

    const noExtRes = builder.buildContext({
      url: "https://chase.com",
      originalFilename: "monthly_statement",
      downloadDate: "2026-05-15",
    });
    expect(noExtRes.standardizedName.endsWith(".nakf")).toBe(true);
  });

  test("extracts and sanitizes approved page metadata without leaking URLs or emails", () => {
    const result = builder.buildContext({
      url: "https://github.com",
      originalFilename: "download.zip",
      pageTitle: "Release v1.0.0 user@domain.com https://secret.link/path",
      downloadDate: "2026-01-01",
    });

    // Standardized name contains no raw email or URL fragments
    expect(result.standardizedName).not.toContain("@");
    expect(result.standardizedName).not.toContain("http");
  });

  test("respects user language preference; normalizes usen to ENG, unknown codes to UND", () => {
    const customLang = builder.buildContext({
      url: "https://apple.com",
      originalFilename: "invoice.pdf",
      userLanguage: "frfr",
      downloadDate: "2026-02-02",
    });
    // frfr is not in LANGUAGE_MAP_3 and not 3-letter — becomes UND
    expect(customLang.structuredInput.language).toBe("UND");

    const invalidLang = builder.buildContext({
      url: "https://apple.com",
      originalFilename: "invoice.pdf",
      userLanguage: "too_long",
      downloadDate: "2026-02-02",
    });
    expect(invalidLang.structuredInput.language).toBe("UND");
  });

  test("generates explainable transformation trace for auditability", () => {
    const result = builder.buildContext({
      url: "https://microsoft.com",
      originalFilename: "quarterly report.xlsx",
      downloadDate: "2026-03-31",
    });

    expect(result.trace).toBeDefined();
    expect(result.trace.generatedName).toBe(result.standardizedName);
    expect(result.trace.steps.length).toBeGreaterThanOrEqual(4);
    expect(result.trace.steps.some((s) => s.appliedRule === "language_default")).toBe(true);
    expect(result.trace.steps.some((s) => s.appliedRule === "date_format")).toBe(true);
  });
});
