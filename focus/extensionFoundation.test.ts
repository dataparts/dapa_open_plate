/**
 * Tests for Extension Foundation (Task 3.2)
 */

import * as fs from "fs";
import * as path from "path";
import { ExtensionStorageService } from "../extension/src/storage/extensionStorage";
import { DEFAULT_EXTENSION_SETTINGS, DEFAULT_NAMING_PREFERENCES } from "../extension/src/storage/types";

describe("Phase 3, Task 3.2 — Extension Foundation", () => {
  const extDir = path.resolve(__dirname, "..", "extension");
  const manifestPath = path.resolve(extDir, "manifest.json");

  describe("Manifest V3 Configuration", () => {
    test("manifest.json exists and conforms to Manifest V3 specification", () => {
      expect(fs.existsSync(manifestPath)).toBe(true);
      const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf-8"));

      expect(manifest.manifest_version).toBe(3);
      expect(manifest.name).toBe("OpenPlate - Universal File Naming");
      expect(manifest.version).toBe("1.0.0");
      expect(manifest.permissions).toContain("downloads");
      expect(manifest.permissions).toContain("storage");
      expect(manifest.permissions).toContain("activeTab");

      expect(manifest.background).toBeDefined();
      expect(manifest.background.service_worker).toBeDefined();
      expect(manifest.background.type).toBe("module");

      expect(manifest.action).toBeDefined();
      expect(manifest.action.default_popup).toBeDefined();

      expect(manifest.options_ui).toBeDefined();
      expect(manifest.options_ui.page).toBeDefined();
    });
  });

  describe("Extension Storage Service", () => {
    let storage: ExtensionStorageService;

    beforeEach(() => {
      storage = new ExtensionStorageService();
    });

    test("initializes with documented default settings", async () => {
      const settings = await storage.getSettings();
      expect(settings.preferences.language).toBe(DEFAULT_EXTENSION_SETTINGS.preferences.language);
      expect(settings.conflictAction).toBe(DEFAULT_EXTENSION_SETTINGS.conflictAction);
      expect(settings.globalMode).toBe(DEFAULT_EXTENSION_SETTINGS.globalMode);
      expect(settings.interceptAmbientDownloads).toBe(true);
      expect(settings.customSites).toEqual({});
      expect(settings.recentStandardizations).toEqual([]);
    });

    test("persists partial settings updates correctly", async () => {
      await storage.saveSettings({
        preferences: {
          ...DEFAULT_NAMING_PREFERENCES,
          language: "frfr",
        },
        conflictAction: "prompt",
        globalMode: "auto",
        customSites: { "custom.org": "corg" },
      });

      const updated = await storage.getSettings();
      expect(updated.preferences.language).toBe("frfr");
      expect(updated.conflictAction).toBe("prompt");
      expect(updated.globalMode).toBe("auto");
      expect(updated.customSites["custom.org"]).toBe("corg");
    });

    test("records history items and caps at 50 records", async () => {
      for (let i = 0; i < 55; i++) {
        await storage.recordStandardization({
          rawName: `file_${i}.pdf`,
          standardizedName: `site_user_doc_usen_2026_01_01_${i}.pdf`,
          domain: "example.com",
          mode: "suggest",
          isCanonical: true,
        });
      }

      const settings = await storage.getSettings();
      expect(settings.recentStandardizations.length).toBe(50);
      expect(settings.recentStandardizations[0].rawName).toBe("file_54.pdf");

      await storage.clearHistory();
      const cleared = await storage.getSettings();
      expect(cleared.recentStandardizations.length).toBe(0);
    });
  });

  describe("Single Light-Only Theme Verification", () => {
    test("popup.css contains no dark theme tokens, selectors, or media queries", () => {
      const popupCss = fs.readFileSync(path.resolve(extDir, "src", "popup", "popup.css"), "utf-8");
      expect(popupCss).not.toContain('[data-theme="dark"]');
      expect(popupCss).not.toContain("prefers-color-scheme: dark");
      expect(popupCss).toContain("color-scheme: light;");
    });

    test("options.css contains no dark theme tokens, selectors, or media queries", () => {
      const optionsCss = fs.readFileSync(path.resolve(extDir, "src", "options", "options.css"), "utf-8");
      expect(optionsCss).not.toContain('[data-theme="dark"]');
      expect(optionsCss).not.toContain("prefers-color-scheme: dark");
      expect(optionsCss).toContain("color-scheme: light;");
    });
  });

  describe("Packaged Build Output", () => {
    test("verifies extension/dist contains all loadable unpacked extension files", () => {
      const distDir = path.resolve(extDir, "dist");
      expect(fs.existsSync(distDir)).toBe(true);

      const requiredFiles = [
        "manifest.json",
        path.join("background", "service-worker.js"),
        path.join("popup", "popup.html"),
        path.join("popup", "popup.css"),
        path.join("popup", "popup.js"),
        path.join("options", "options.html"),
        path.join("options", "options.css"),
        path.join("options", "options.js"),
        path.join("context", "contextBuilder.js"),
        path.join("dictionary", "siteDictionary.js"),
        path.join("storage", "extensionStorage.js"),
        path.join("engine", "generator.js"),
      ];

      for (const req of requiredFiles) {
        expect(fs.existsSync(path.join(distDir, req))).toBe(true);
      }
    });
  });
});
