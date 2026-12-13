/**
 * Tests for Custom Naming Preferences (Task 3.8)
 */

import { DownloadContextBuilder } from "../extension/src/context/contextBuilder";
import { ExtensionStorageService } from "../extension/src/storage/extensionStorage";
import { DEFAULT_NAMING_PREFERENCES } from "../extension/src/storage/types";

describe("Phase 3, Task 3.8 — Custom Naming Preferences", () => {
  let builder: DownloadContextBuilder;
  let storage: ExtensionStorageService;

  beforeEach(() => {
    builder = new DownloadContextBuilder();
    storage = new ExtensionStorageService();
  });

  describe("Custom Component Overrides", () => {
    test("supports Place, Persona, and Purpose naming preferences", () => {
      const res = builder.buildContext({
        url: "https://google.com",
        originalFilename: "statement.pdf",
        downloadDate: "2026-10-23",
        preferences: {
          ...DEFAULT_NAMING_PREFERENCES,
          placeOverride: "myco",
          personaOverride: "pers",
          purposeOverride: "stmt",
        },
      });

      expect(res.structuredInput.place).toBe("myco");
      expect(res.structuredInput.persona).toBe("pers");
      expect(res.structuredInput.purpose).toBe("stmt");
      expect(res.isCanonical).toBe(false);
      expect(res.standardizedName).toBe("myco_pers_stmt_usen_2026_10_23.pdf");
    });

    test("supports custom word-to-abbreviation preferences", () => {
      const res = builder.buildContext({
        url: "https://google.com",
        originalFilename: "october invoice.pdf",
        downloadDate: "2026-10-23",
        preferences: {
          ...DEFAULT_NAMING_PREFERENCES,
          customAbbreviations: {
            invoice: "inv", // custom override of canonical 'invc'
          },
        },
      });

      expect(res.structuredInput.persona).toBe("octb");
      expect(res.structuredInput.purpose).toBe("inv");
      expect(res.isCanonical).toBe(false);
    });

    test("supports custom language and date format preferences", () => {
      const res = builder.buildContext({
        url: "https://google.com",
        originalFilename: "report.pdf",
        downloadDate: "2026-10-23",
        preferences: {
          ...DEFAULT_NAMING_PREFERENCES,
          language: "frfr",
          dateFormat: "YYYYMMDD",
        },
      });

      expect(res.structuredInput.language).toBe("frfr");
      expect(res.structuredInput.date).toBe("20261023");
      expect(res.isCanonical).toBe(false);
      expect(res.standardizedName).toBe("gogl_rprt_frfr_20261023.pdf");
    });

    test("supports optional naming component toggles", () => {
      const withoutOptional = builder.buildContext({
        url: "https://google.com",
        originalFilename: "quarterly project report.pdf",
        downloadDate: "2026-10-23",
        preferences: {
          ...DEFAULT_NAMING_PREFERENCES,
          includePurpose: false,
          includeExtras: false,
          includeLanguage: false,
          includeDate: false,
        },
      });

      expect(withoutOptional.structuredInput.purpose).toBeUndefined();
      expect(withoutOptional.structuredInput.extra).toBeUndefined();
      expect(withoutOptional.structuredInput.language).toBeUndefined();
      expect(withoutOptional.structuredInput.date).toBeUndefined();
      expect(withoutOptional.isCanonical).toBe(false);
      expect(withoutOptional.standardizedName).toBe("gogl_qrtr.pdf");
    });
  });

  describe("Website-Specific Naming Rules", () => {
    test("supports per-site place, persona, and purpose overrides", () => {
      const res = builder.buildContext({
        url: "https://intranet.corp",
        originalFilename: "timesheet.pdf",
        downloadDate: "2026-10-23",
        siteConfig: {
          customPlace: "corp",
          customPersona: "user",
          customPurpose: "time",
        },
      });

      expect(res.structuredInput.place).toBe("corp");
      expect(res.structuredInput.persona).toBe("user");
      expect(res.structuredInput.purpose).toBe("time");
      expect(res.isCanonical).toBe(false);
    });
  });

  describe("Canonical Standard Protection", () => {
    test("default OpenPlate naming standard remains unchanged when no custom preferences applied", () => {
      const canonicalRes = builder.buildContext({
        url: "https://google.com",
        originalFilename: "chrome passwords.csv",
        downloadDate: "2026-10-23",
      });

      expect(canonicalRes.isCanonical).toBe(true);
      expect(canonicalRes.standardizedName).toBe("gogl_chrm_pswd_usen_2026_10_23.csv");
    });

    test("reset to defaults restores the canonical standard", async () => {
      await storage.saveSettings({
        preferences: {
          ...DEFAULT_NAMING_PREFERENCES,
          placeOverride: "custom",
          language: "esmx",
        },
      });

      let settings = await storage.getSettings();
      expect(settings.preferences.placeOverride).toBe("custom");

      // Reset
      await storage.resetPreferencesToDefault();
      settings = await storage.getSettings();
      expect(settings.preferences.placeOverride).toBeUndefined();
      expect(settings.preferences.language).toBe("usen");

      const res = builder.buildContext({
        url: "https://google.com",
        originalFilename: "chrome passwords.csv",
        downloadDate: "2026-10-23",
        preferences: settings.preferences,
      });

      expect(res.isCanonical).toBe(true);
      expect(res.standardizedName).toBe("gogl_chrm_pswd_usen_2026_10_23.csv");
    });
  });
});
