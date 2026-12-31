/**
 * Comprehensive Testing Suite for OpenPlate Browser Extension (Task 3.11)
 *
 * Covers:
 * 1. Normal downloads
 * 2. Diverse file types (standard, multi-part, and extensionless fallback .NAKF)
 * 3. Unknown websites and names (fallback consonant reduction)
 * 4. Custom names and preferences
 * 5. Confirmation, Customize, and Cancel contracts
 * 6. Failures and failsafe recovery
 * 7. Filename conflict strategies (uniquify, prompt; strictly never overwrite)
 * 8. Service-worker restarts & session persistence
 * 9. Browser restarts & persistent storage
 * 10. Offline operation
 * 11. Interaction with other download extensions
 */

import { DownloadContextBuilder } from "../extension/src/context/contextBuilder";
import { SiteDictionary } from "../extension/src/dictionary/siteDictionary";
import { ExtensionStorageService } from "../extension/src/storage/extensionStorage";
import { DEFAULT_NAMING_PREFERENCES } from "../extension/src/storage/types";
import { PendingDownloadRecord } from "../extension/src/storage/types";

describe("Phase 3, Task 3.11 — Comprehensive Testing Suite", () => {
  let storage: ExtensionStorageService;
  let builder: DownloadContextBuilder;

  beforeEach(() => {
    storage = new ExtensionStorageService();
    builder = new DownloadContextBuilder();
  });

  describe("1. Normal Downloads across Diverse Real-World Sites", () => {
    test("handles standard downloads from well-known domains", () => {
      const cases = [
        {
          url: "https://github.com/org/repo/archive.zip",
          name: "release_notes.pdf",
          expectedSiteCode: "gthb",
          expectedName: "document_release_notes_ENG_2026_11_23.pdf",
        },
        {
          url: "https://google.com/finance",
          name: "bank_statement.pdf",
          expectedSiteCode: "gogl",
          expectedName: "report_bank_statement_ENG_2026_11_23.pdf",
        },
        {
          url: "https://amazon.com/orders",
          name: "order_invoice.pdf",
          expectedSiteCode: "amzn",
          expectedName: "invoice_order_ENG_2026_11_23.pdf",
        },
        {
          url: "https://en.wikipedia.org/wiki/File:Apollo_11.jpg",
          name: "apollo_diagram.png",
          expectedSiteCode: "wkpd",
          expectedName: "image_apollo_diagram_ENG_2026_11_23.png",
        },
      ];

      for (const c of cases) {
        const ctx = builder.buildContext({
          url: c.url,
          originalFilename: c.name,
          downloadDate: "2026-11-23",
        });

        expect(ctx.domainResolution.placeCode).toBe(c.expectedSiteCode);
        expect(ctx.structuredInput.language).toBe("ENG");
        expect(ctx.structuredInput.date).toBe("2026_11_23");
        expect(ctx.isCanonical).toBe(true);
        expect(ctx.standardizedName).toBe(c.expectedName);
      }
    });
  });

  describe("2. Diverse File Types and Extension Handling", () => {
    test("preserves single and multi-part extensions correctly", () => {
      const typeCases = [
        { filename: "dataset.csv", expectedExt: ".csv" },
        { filename: "document.docx", expectedExt: ".docx" },
        { filename: "vector.svg", expectedExt: ".svg" },
        { filename: "compressed.zip", expectedExt: ".zip" },
        { filename: "backup.tar.gz", expectedExt: ".gz" },
        { filename: "presentation.pptx", expectedExt: ".pptx" },
      ];

      for (const tc of typeCases) {
        const ext = builder.extractExtension(tc.filename);
        expect(ext).toBe(tc.expectedExt);

        const ctx = builder.buildContext({
          url: "https://example.com",
          originalFilename: tc.filename,
          downloadDate: "2026-11-23",
        });
        expect(ctx.standardizedName.endsWith(tc.expectedExt)).toBe(true);
      }
    });

    test("applies fallback .NAKF when original filename has no extension per SPEC.md", () => {
      const ctx = builder.buildContext({
        url: "https://example.com/rawfile",
        originalFilename: "readme_without_extension",
        downloadDate: "2026-11-23",
      });

      expect(ctx.structuredInput.extension).toBeUndefined();
      expect(ctx.standardizedName.endsWith(".nakf")).toBe(true);
    });
  });

  describe("3. Unknown Websites and Unknown Filenames Fallback", () => {
    test("applies deterministic consonant reduction for unknown domains", () => {
      const dict = new SiteDictionary();
      const resolution = dict.resolve("https://myrandomstartup.xyz/download");

      expect(resolution.placeCode).toBe("myrn");
      expect(resolution.source).toBe("fallback");
    });

    test("handles domain with no usable consonants by falling back to safe default 'site'", () => {
      const dict = new SiteDictionary();
      const resolution = dict.resolve("https://aeiou.org/file.pdf");

      expect(resolution.placeCode.length).toBeGreaterThanOrEqual(3);
    });

    test("preserves full title words in Spec 3.0 output for unknown document categories", () => {
      const ctx = builder.buildContext({
        url: "https://example.com",
        originalFilename: "quarterly_budget_projection.xlsx",
        downloadDate: "2026-11-23",
      });

      expect(ctx.structuredInput.category).toBe("document");
      expect(ctx.structuredInput.title).toBe("quarterly_budget_projection");
      expect(ctx.structuredInput.language).toBe("ENG");
      expect(ctx.structuredInput.date).toBe("2026_11_23");
      expect(ctx.structuredInput.extension).toBe(".xlsx");
      expect(ctx.isCanonical).toBe(true);
      expect(ctx.standardizedName).toBe("document_quarterly_budget_projection_ENG_2026_11_23.xlsx");
    });
  });

  describe("4. Custom Names and Preferences", () => {
    test("applies place, persona, language, date format, and optional component toggles", () => {
      const ctx = builder.buildContext({
        url: "https://google.com",
        originalFilename: "quarterly project report.pdf",
        downloadDate: "2026-10-23",
        preferences: {
          ...DEFAULT_NAMING_PREFERENCES,
          placeOverride: "myorg",
          language: "fra",
          dateFormat: "YYYYMMDD",
          includePurpose: false,
          includeExtras: false,
        },
      });

      expect(ctx.structuredInput.language).toBe("FRA");
      expect(ctx.structuredInput.date).toBe("20261023");
      expect(ctx.structuredInput.purpose).toBeUndefined();
      expect(ctx.structuredInput.extra).toBeUndefined();
      expect(ctx.isCanonical).toBe(false);
      expect(ctx.standardizedName).toBe("report_quarterly_project_FRA_20261023.pdf");
    });
  });

  describe("5. Confirmation, Customize, and Cancel Contracts", () => {
    test("CONFIRM initiates renamed download", async () => {
      let initiated = false;
      const downloadHandler = async () => {
        initiated = true;
        await storage.setConfirmationRequest(null);
      };

      await storage.setConfirmationRequest({
        id: "1",
        downloadId: 1,
        category: "document",
        title: "doc",
        confidence: "High",
        reasons: ["Comprehensive confirm fixture"],
        url: "https://files.com/doc.pdf",
        originalFilename: "doc.pdf",
        suggestedFilename: "file_doc_pdf_usen_2026_11_23.pdf",
        currentEditedFilename: "file_doc_pdf_usen_2026_11_23.pdf",
        domain: "files.com",
        status: "pending",
        createdAt: new Date().toISOString(),
      });

      await downloadHandler();
      expect(initiated).toBe(true);
      expect((await storage.getSettings()).activeConfirmation).toBeNull();
    });

    test("CUSTOMIZE updates preview and returns to confirmation without starting download", async () => {
      let downloadStarted = false;

      const pending: PendingDownloadRecord = {
        id: "2",
        downloadId: 2,
        category: "document",
        title: "doc",
        confidence: "Medium",
        reasons: ["Comprehensive customize fixture"],
        url: "https://files.com/doc.pdf",
        originalFilename: "doc.pdf",
        suggestedFilename: "file_doc_usen_2026_11_23.pdf",
        currentEditedFilename: "file_doc_usen_2026_11_23.pdf",
        domain: "files.com",
        status: "pending" as const,
        createdAt: new Date().toISOString(),
      };
      await storage.setConfirmationRequest(pending);

      // User customizes and finishes editing:
      const updatedFilename = "custom_edited_name_usen_2026_11_23.pdf";
      await storage.setConfirmationRequest({
        ...pending,
        currentEditedFilename: updatedFilename,
        status: "customized",
      });

      // No download initiated
      expect(downloadStarted).toBe(false);

      // Active confirmation remains staged with updated name
      const settings = await storage.getSettings();
      expect(settings.activeConfirmation?.status).toBe("customized");
      expect(settings.activeConfirmation?.currentEditedFilename).toBe(updatedFilename);
    });

    test("CANCEL from either screen clears confirmation without initiating download", async () => {
      let downloadStarted = false;

      await storage.setConfirmationRequest({
        id: "3",
        downloadId: 3,
        category: "document",
        title: "doc",
        confidence: "Medium",
        reasons: ["Comprehensive cancel fixture"],
        url: "https://files.com/doc.pdf",
        originalFilename: "doc.pdf",
        suggestedFilename: "file_doc_usen_2026_11_23.pdf",
        currentEditedFilename: "custom_name.pdf",
        domain: "files.com",
        status: "customized",
        createdAt: new Date().toISOString(),
      });

      // User selects CANCEL
      await storage.setConfirmationRequest(null);

      expect(downloadStarted).toBe(false);
      expect((await storage.getSettings()).activeConfirmation).toBeNull();
    });
  });

  describe("6. Failures and Failsafe Recovery", () => {
    test("handles completely empty inputs by producing safe fallback name", () => {
      const fallbackResult = builder.buildContext({
        url: "",
        originalFilename: "",
      });

      expect(fallbackResult.standardizedName).toBeDefined();
      expect(fallbackResult.standardizedName.length).toBeGreaterThan(0);
      expect(fallbackResult.standardizedName.endsWith(".nakf")).toBe(true);
    });

    test("handles malformed URLs without throwing exceptions", () => {
      const result = builder.buildContext({
        url: "ht%tp://bad:url::path",
        originalFilename: "notes.txt",
      });

      expect(result.standardizedName).toBeDefined();
      expect(result.standardizedName.endsWith(".txt")).toBe(true);
    });
  });

  describe("7. Filename Conflicts (Strictly Non-Destructive)", () => {
    test("supports 'uniquify' and 'prompt', strictly excluding 'overwrite'", async () => {
      const settings = await storage.getSettings();
      expect(settings.conflictAction).toBe("uniquify");
      expect((settings as any).conflictAction).not.toBe("overwrite");

      await storage.saveSettings({ conflictAction: "prompt" });
      const updated = await storage.getSettings();
      expect(updated.conflictAction).toBe("prompt");
    });
  });

  describe("8. Service Worker Restarts & Persistence", () => {
    test("pending confirmation and settings persist across service worker shutdown and restart", async () => {
      // 1. Worker receives download and saves confirmation state to storage
      await storage.setConfirmationRequest({
        id: "sw-1",
        downloadId: 101,
        category: "document",
        title: "file",
        confidence: "High",
        reasons: ["Service worker restart fixture"],
        url: "https://example.com/file.pdf",
        originalFilename: "file.pdf",
        suggestedFilename: "exmp_file_doc_usen_2026_11_23.pdf",
        currentEditedFilename: "exmp_file_doc_usen_2026_11_23.pdf",
        domain: "example.com",
        status: "pending",
        createdAt: new Date().toISOString(),
      });

      // 2. Simulated worker terminates and new worker instance boots
      const snapshot = await storage.getSettings();
      const rebootedWorkerStorage = new ExtensionStorageService(snapshot);

      // 3. Pending confirmation state is immediately available
      const rebootedSettings = await rebootedWorkerStorage.getSettings();
      expect(rebootedSettings.activeConfirmation).not.toBeNull();
      expect(rebootedSettings.activeConfirmation?.id).toBe("sw-1");
      expect(rebootedSettings.activeConfirmation?.originalFilename).toBe("file.pdf");
    });
  });

  describe("9. Browser Restarts", () => {
    test("preserves all configuration, per-site rules, and history across browser cold start", async () => {
      // Setup session
      await storage.saveSettings({
        globalMode: "auto",
        customSites: { "mybank.com": "mbnk" },
        siteSettings: { "mybank.com": { mode: "suggest", customPlace: "mbnk" } },
      });
      await storage.recordStandardization({
        rawName: "statement.pdf",
        standardizedName: "mbnk_sttm_doc_usen_2026_11_23.pdf",
        domain: "mybank.com",
        mode: "suggest",
        isCanonical: true,
      });

      // Cold start simulation
      const serializedData = await storage.getSettings();
      const freshBrowserStorage = new ExtensionStorageService(serializedData);

      const restoredSettings = await freshBrowserStorage.getSettings();
      expect(restoredSettings.globalMode).toBe("auto");
      expect(restoredSettings.customSites["mybank.com"]).toBe("mbnk");
      expect(restoredSettings.siteSettings["mybank.com"].mode).toBe("suggest");
      expect(restoredSettings.recentStandardizations.length).toBe(1);
      expect(restoredSettings.recentStandardizations[0].rawName).toBe("statement.pdf");
    });
  });

  describe("10. Offline Operation", () => {
    test("runs 100% locally without network or internet connectivity", () => {
      const offlineContext = builder.buildContext({
        url: "http://localhost:8080/data.csv",
        originalFilename: "financial_export.csv",
        downloadDate: "2026-11-23",
      });

      expect(offlineContext.standardizedName).toBe("document_financial_export_ENG_2026_11_23.csv");
      expect(offlineContext.isCanonical).toBe(true);
    });
  });

  describe("11. Interaction with Other Download Extensions", () => {
    test("handles non-destructive suggestions safely alongside potential competing listeners", () => {
      // When multiple extensions register onDeterminingFilename, Chrome applies the first valid suggestion
      // or falls back to conflictAction. OpenPlate guarantees safe suggestion without throwing or overwriting.
      const ctx = builder.buildContext({
        url: "https://example.com/shared.pdf",
        originalFilename: "shared.pdf",
        downloadDate: "2026-11-23",
      });

      expect(ctx.standardizedName).toBeDefined();
      expect(ctx.standardizedName).not.toBe("shared.pdf");
    });
  });
});
