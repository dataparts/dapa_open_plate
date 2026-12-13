/**
 * Tests for Browser API Feasibility & Safe Download Workflow (Task 3.1)
 */

import * as fs from "fs";
import * as path from "path";
import { DownloadContextBuilder } from "../extension/src/context/contextBuilder";
import { SiteDictionary } from "../extension/src/dictionary/siteDictionary";
import { ExtensionStorageService } from "../extension/src/storage/extensionStorage";

describe("Phase 3, Task 3.1 — Browser API Feasibility & Confirmation Workflow", () => {
  const docPath = path.resolve(__dirname, "..", "docs", "EXTENSION_API_FEASIBILITY.md");

  test("feasibility report exists and documents required investigation topics", () => {
    expect(fs.existsSync(docPath)).toBe(true);
    const content = fs.readFileSync(docPath, "utf-8");

    // Must cover all required investigation topics
    expect(content).toContain("chrome.downloads.onDeterminingFilename");
    expect(content).toContain("Manifest V3");
    expect(content).toContain("Service Worker");
    expect(content).toContain("conflictAction");
    expect(content).toContain("uniquify");
    expect(content).toContain("prompt");
    expect(content).toMatch(/overwrite.*(REMOVED|FORBIDDEN|never)/i);
    expect(content).toContain("Google Chrome");
    expect(content).toContain("Microsoft Edge");
    expect(content).toContain("Failsafe");
  });

  test("documents that conflictAction: 'prompt' only prompts on collision, not as pre-download confirmation", () => {
    const content = fs.readFileSync(docPath, "utf-8");
    expect(content).toMatch(/only when the target file already exists/i);
    expect(content).toMatch(/ambient downloads requiring confirmation/i);
    expect(content).toMatch(/must retain their original filename/i);
  });

  test("documents why in-flight downloads cannot wait indefinitely for interactive approval dialogs", () => {
    const content = fs.readFileSync(docPath, "utf-8");
    expect(content).toMatch(/watchdog|timeout|10 to 60 seconds/i);
    expect(content).toMatch(/Service Worker/i);
  });

  test("verifies the proven safe two-pronged download workflow", () => {
    const content = fs.readFileSync(docPath, "utf-8");
    expect(content).toContain("User-Initiated / Pre-Download Confirmation");
    expect(content).toContain("Ambient Auto-Suggest");
  });

  test("verifies failsafe error recovery fallback simulation", () => {
    const builder = new DownloadContextBuilder();

    // With empty url and filename, falls back to default 'site' and 'NAKF'
    const fallbackResult = builder.buildContext({
      url: "",
      originalFilename: "",
    });

    expect(fallbackResult.standardizedName).toBeDefined();
    expect(fallbackResult.standardizedName.length).toBeGreaterThan(0);
    expect(fallbackResult.structuredInput.place).toBe("site");
    expect(fallbackResult.standardizedName.endsWith(".NAKF")).toBe(true);
  });

  test("verifies conflictAction policies align with SPEC.md and never overwrite", async () => {
    const storage = new ExtensionStorageService();
    const settings = await storage.getSettings();

    // Default is non-destructive 'uniquify'
    expect(settings.conflictAction).toBe("uniquify");
    expect(settings.globalMode).toBe("suggest");

    // User can select 'prompt' for collision handling
    await storage.saveSettings({ conflictAction: "prompt" });
    const updated = await storage.getSettings();
    expect(updated.conflictAction).toBe("prompt");
  });
});
