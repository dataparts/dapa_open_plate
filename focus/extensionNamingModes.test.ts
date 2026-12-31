/**
 * Tests for Download Naming Modes & Per-Site Configuration (Task 3.6)
 */

import { ExtensionStorageService } from "../extension/src/storage/extensionStorage";
import { DownloadNamingMode } from "../extension/src/storage/types";

describe("Phase 3, Task 3.6 — Download Naming Modes", () => {
  let storage: ExtensionStorageService;

  beforeEach(() => {
    storage = new ExtensionStorageService();
  });

  describe("Download Naming Modes Supported", () => {
    test("initializes in safe SUGGEST mode by default", async () => {
      const settings = await storage.getSettings();
      expect(settings.globalMode).toBe("ask");
      expect(await storage.getEffectiveModeForDomain("google.com")).toBe("ask");
    });

    test("supports OFF mode to disable automatic naming", async () => {
      await storage.saveSettings({ globalMode: "off" });
      const settings = await storage.getSettings();
      expect(settings.globalMode).toBe("off");
      expect(await storage.getEffectiveModeForDomain("example.com")).toBe("off");
    });

    test("supports AUTO mode when explicitly enabled by user", async () => {
      await storage.saveSettings({ globalMode: "auto" });
      const settings = await storage.getSettings();
      expect(settings.globalMode).toBe("auto");
      expect(await storage.getEffectiveModeForDomain("example.com")).toBe("auto");
    });

    test("normalizes the legacy PAUSE alias to Off", async () => {
      await storage.saveSettings({ globalMode: "pause" });
      expect((await storage.getSettings()).globalMode).toBe("off");
      expect(await storage.getEffectiveModeForDomain("github.com")).toBe("off");
      expect(await storage.getEffectiveModeForDomain("google.com")).toBe("off");
    });

    test("normalizes the legacy KEEP_ORIGINAL alias to Off", async () => {
      await storage.saveSettings({ globalMode: "keep_original" });
      expect((await storage.getSettings()).globalMode).toBe("off");
      expect(await storage.getEffectiveModeForDomain("site.com")).toBe("off");
    });
  });

  describe("Per-Site Settings", () => {
    test("allows configuring individual website modes overriding global mode", async () => {
      // Global is SUGGEST
      expect(await storage.getEffectiveModeForDomain("github.com")).toBe("ask");

      // Configure github.com as AUTO
      await storage.setSiteConfig("github.com", { mode: "auto" });
      expect(await storage.getEffectiveModeForDomain("github.com")).toBe("auto");

      // Other sites still use global mode
      expect(await storage.getEffectiveModeForDomain("google.com")).toBe("ask");

      // Configure intranet as OFF
      await storage.setSiteConfig("intranet.local", { mode: "off" });
      expect(await storage.getEffectiveModeForDomain("intranet.local")).toBe("off");

      // Removing site config restores global mode
      await storage.removeSiteConfig("github.com");
      expect(await storage.getEffectiveModeForDomain("github.com")).toBe("ask");
    });

    test("legacy PAUSE alias resolves to Off over per-site configurations", async () => {
      await storage.setSiteConfig("github.com", { mode: "auto" });
      expect(await storage.getEffectiveModeForDomain("github.com")).toBe("auto");

      // Global PAUSE overrides site settings
      await storage.saveSettings({ globalMode: "pause" });
      expect(await storage.getEffectiveModeForDomain("github.com")).toBe("off");
      expect(await storage.getEffectiveModeForDomain("google.com")).toBe("off");
    });
  });
});
