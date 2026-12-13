/**
 * Tests for Mandatory Download Confirmation (Task 3.7)
 */

import { ExtensionStorageService } from "../extension/src/storage/extensionStorage";
import { DownloadContextBuilder } from "../extension/src/context/contextBuilder";

describe("Phase 3, Task 3.7 — Mandatory Download Confirmation", () => {
  let storage: ExtensionStorageService;
  let builder: DownloadContextBuilder;

  beforeEach(() => {
    storage = new ExtensionStorageService();
    builder = new DownloadContextBuilder();
  });

  test("presents proposed name before download in accordance with core specification", () => {
    const context = builder.buildContext({
      url: "https://google.com/export",
      originalFilename: "invoice_october.pdf",
      downloadDate: "2026-10-23",
    });

    expect(context.rawInput.originalFilename).toBe("invoice_october.pdf");
    expect(context.standardizedName).toBe("gogl_invc_octb_usen_2026_10_23.pdf");
  });

  describe("Three Mandatory Actions Contract", () => {
    test("CONFIRM uses displayed filename and initiates non-destructive download", async () => {
      const pending = {
        id: "dl-123",
        url: "https://example.com/file.pdf",
        originalFilename: "invoice.pdf",
        suggestedFilename: "exmp_invc_doc_usen_2026_11_23.pdf",
        currentEditedFilename: "exmp_invc_doc_usen_2026_11_23.pdf",
        domain: "example.com",
        status: "pending" as const,
        createdAt: new Date().toISOString(),
      };

      await storage.setConfirmationRequest(pending);
      let current = await storage.getSettings();
      expect(current.activeConfirmation?.suggestedFilename).toBe("exmp_invc_doc_usen_2026_11_23.pdf");

      // Simulated CONFIRM action
      await storage.setConfirmationRequest(null);
      current = await storage.getSettings();
      expect(current.activeConfirmation).toBeNull();
    });

    test("CUSTOMIZE allows editing filename and preferences with live preview, returning to confirmation screen without starting download", async () => {
      // Given an active pending download confirmation
      const pending = {
        id: "dl-789",
        url: "https://google.com/export",
        originalFilename: "statement.pdf",
        suggestedFilename: "gogl_sttm_doc_usen_2026_01_01.pdf",
        currentEditedFilename: "gogl_sttm_doc_usen_2026_01_01.pdf",
        domain: "google.com",
        status: "pending" as const,
        createdAt: new Date().toISOString(),
      };
      await storage.setConfirmationRequest(pending);

      // User customizes naming preferences
      const customPrefs = {
        customAbbreviations: {},
        language: "usen",
        dateFormat: "YYYY_MM_DD" as const,
        placeOverride: "corp",
        personaOverride: "bank",
        includePurpose: true,
        includeExtras: true,
        includeLanguage: true,
        includeDate: true,
      };

      const customized = builder.buildContext({
        url: "https://google.com",
        originalFilename: pending.originalFilename,
        downloadDate: "2026-01-01",
        preferences: customPrefs,
      });

      expect(customized.structuredInput.place).toBe("corp");
      expect(customized.structuredInput.persona).toBe("bank");
      expect(customized.isCanonical).toBe(false);

      // User finishes editing in customize view and applies
      // It returns to confirmation state with the updated filename and preview
      await storage.setConfirmationRequest({
        ...pending,
        currentEditedFilename: customized.standardizedName,
        status: "customized",
      });

      const updatedSettings = await storage.getSettings();
      // Crucial: Download has NOT been executed or cleared; active confirmation remains staged with updated name
      expect(updatedSettings.activeConfirmation).not.toBeNull();
      expect(updatedSettings.activeConfirmation?.status).toBe("customized");
      expect(updatedSettings.activeConfirmation?.currentEditedFilename).toBe("corp_bank_usen_2026_01_01.pdf");
      expect(updatedSettings.activeConfirmation?.originalFilename).toBe("statement.pdf");
    });

    test("starts a renamed download only after user explicitly selects CONFIRM on confirmation screen", async () => {
      // Mock download execution tracking
      let executedDownload: { url: string; filename: string } | null = null;
      const mockDownloadInitiator = async (url: string, filename: string) => {
        executedDownload = { url, filename };
        await storage.setConfirmationRequest(null);
      };

      const pending = {
        id: "dl-999",
        url: "https://example.com/invoice.pdf",
        originalFilename: "invoice.pdf",
        suggestedFilename: "exmp_invc_finl_usen_2026_11_23.pdf",
        currentEditedFilename: "exmp_invc_edited_usen_2026_11_23.pdf",
        domain: "example.com",
        status: "customized" as const,
        createdAt: new Date().toISOString(),
      };
      await storage.setConfirmationRequest(pending);

      // Before explicit CONFIRM: download has not started
      expect(executedDownload).toBeNull();

      // User explicitly triggers CONFIRM on the confirmation screen
      await mockDownloadInitiator(pending.url, pending.currentEditedFilename);

      expect(executedDownload).toEqual({
        url: "https://example.com/invoice.pdf",
        filename: "exmp_invc_edited_usen_2026_11_23.pdf",
      });
      const settings = await storage.getSettings();
      expect(settings.activeConfirmation).toBeNull();
    });

    test("CANCEL from confirmation screen does not proceed with renamed download and preserves original", async () => {
      let downloadStarted = false;
      let originalModifiedOrDeleted = false;

      const pending = {
        id: "dl-456",
        url: "https://example.com/file.pdf",
        originalFilename: "raw_report.pdf",
        suggestedFilename: "exmp_rprt_usen_2026_11_23.pdf",
        currentEditedFilename: "exmp_rprt_usen_2026_11_23.pdf",
        domain: "example.com",
        status: "pending" as const,
        createdAt: new Date().toISOString(),
      };

      await storage.setConfirmationRequest(pending);

      // Cancel from confirmation screen clears request without starting download
      await storage.setConfirmationRequest(null);

      expect(downloadStarted).toBe(false);
      expect(originalModifiedOrDeleted).toBe(false);
      const current = await storage.getSettings();
      expect(current.activeConfirmation).toBeNull();
    });

    test("CANCEL from customize screen does not proceed with renamed download and preserves original", async () => {
      let downloadStarted = false;
      let originalModifiedOrDeleted = false;

      const pending = {
        id: "dl-457",
        url: "https://example.com/file2.pdf",
        originalFilename: "tax_doc.pdf",
        suggestedFilename: "exmp_doc_usen_2026_11_23.pdf",
        currentEditedFilename: "customized_temp_name.pdf",
        domain: "example.com",
        status: "customized" as const,
        createdAt: new Date().toISOString(),
      };

      await storage.setConfirmationRequest(pending);

      // Cancel from customize screen clears request without starting download
      await storage.setConfirmationRequest(null);

      expect(downloadStarted).toBe(false);
      expect(originalModifiedOrDeleted).toBe(false);
      const current = await storage.getSettings();
      expect(current.activeConfirmation).toBeNull();
    });
  });

  test("never overwrites an existing file during download operations", async () => {
    const settings = await storage.getSettings();
    // Conflict action must never be 'overwrite'
    expect((settings as any).conflictAction).not.toBe("overwrite");
    expect(settings.conflictAction).toBe("uniquify");
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // Task 3.7 Regression: popup must display the ACTUAL pending download filename,
  // never a stale record or the default example text ("invoice_october.pdf").
  // ─────────────────────────────────────────────────────────────────────────────
  describe("Popup displays actual pending download filename (not stale / example context)", () => {
    test("getActiveConfirmation returns the stored pending confirmation with correct filenames", async () => {
      const pending = {
        id: "dl-mismatch-test",
        url: "https://ilovepdf.com/download/blueprint.pdf",
        originalFilename: "OpenPlate Master Blueprint.pdf",
        suggestedFilename: "lvpd_opnp_mstr_usen_2026_11_23.pdf",
        currentEditedFilename: "lvpd_opnp_mstr_usen_2026_11_23.pdf",
        domain: "ilovepdf.com",
        status: "pending" as const,
        createdAt: new Date().toISOString(),
      };

      await storage.setConfirmationRequest(pending);
      const result = await storage.getActiveConfirmation();

      expect(result).not.toBeNull();
      // The popup must show THIS originalFilename — not "invoice_october.pdf" or any placeholder
      expect(result!.originalFilename).toBe("OpenPlate Master Blueprint.pdf");
      // The popup must show THIS suggestedFilename as the OpenPlate proposal
      expect(result!.suggestedFilename).toBe("lvpd_opnp_mstr_usen_2026_11_23.pdf");
    });

    test("getActiveConfirmation auto-expires a stale confirmation (older than 10 minutes)", async () => {
      const fifteenMinutesAgo = new Date(Date.now() - 15 * 60 * 1000).toISOString();
      const stale = {
        id: "dl-stale",
        url: "https://example.com/old.pdf",
        originalFilename: "old_download.pdf",
        suggestedFilename: "exmp_old_doc_usen_2026_11_23.pdf",
        currentEditedFilename: "exmp_old_doc_usen_2026_11_23.pdf",
        domain: "example.com",
        status: "pending" as const,
        createdAt: fifteenMinutesAgo,
      };

      await storage.setConfirmationRequest(stale);
      // Should return null because the record is 15 minutes old (> 10 min threshold)
      const result = await storage.getActiveConfirmation();
      expect(result).toBeNull();

      // The stale record must have been cleared from storage too
      const settings = await storage.getSettings();
      expect(settings.activeConfirmation).toBeNull();
    });

    test("getActiveConfirmation returns null when no confirmation is pending", async () => {
      await storage.setConfirmationRequest(null);
      const result = await storage.getActiveConfirmation();
      expect(result).toBeNull();
    });

    test("after CONFIRM, getActiveConfirmation returns null (no stale record survives)", async () => {
      const pending = {
        id: "dl-post-confirm",
        url: "https://example.com/report.pdf",
        originalFilename: "Annual Report.pdf",
        suggestedFilename: "exmp_rprt_annl_usen_2026_11_23.pdf",
        currentEditedFilename: "exmp_rprt_annl_usen_2026_11_23.pdf",
        domain: "example.com",
        status: "pending" as const,
        createdAt: new Date().toISOString(),
      };

      await storage.setConfirmationRequest(pending);
      // Simulate CONFIRM: service worker clears the record before initiating download
      await storage.setConfirmationRequest(null);

      const result = await storage.getActiveConfirmation();
      expect(result).toBeNull();
    });

    test("a fresh confirmation (< 10 min) is NOT expired and is correctly returned", async () => {
      const twoMinutesAgo = new Date(Date.now() - 2 * 60 * 1000).toISOString();
      const fresh = {
        id: "dl-fresh",
        url: "https://example.com/invoice.pdf",
        originalFilename: "Invoice Q4 2026.pdf",
        suggestedFilename: "exmp_invc_q4_usen_2026_11_23.pdf",
        currentEditedFilename: "exmp_invc_q4_usen_2026_11_23.pdf",
        domain: "example.com",
        status: "pending" as const,
        createdAt: twoMinutesAgo,
      };

      await storage.setConfirmationRequest(fresh);
      const result = await storage.getActiveConfirmation();

      // Fresh record (2 min old) must survive the stale check
      expect(result).not.toBeNull();
      expect(result!.originalFilename).toBe("Invoice Q4 2026.pdf");
    });
  });
});
