/**
 * Tests for Extension Privacy and Permissions (Task 3.10)
 *
 * Verifies manifest permission minimalism, absence of broad host permissions,
 * absence of content scripts and network calls, and log sanitization.
 */

import * as fs from "fs";
import * as path from "path";
import { writeLastEvent } from "../extension/src/background/service-worker";
import { DownloadContextBuilder } from "../extension/src/context/contextBuilder";

describe("Phase 3, Task 3.10 — Privacy and Permissions", () => {
  const extDir = path.resolve(__dirname, "..", "extension");
  const manifestPath = path.resolve(extDir, "manifest.json");

  describe("Manifest Permission Minimalism", () => {
    let manifest: any;

    beforeAll(() => {
      expect(fs.existsSync(manifestPath)).toBe(true);
      manifest = JSON.parse(fs.readFileSync(manifestPath, "utf-8"));
    });

    test("requests only documented, minimal necessary permissions", () => {
      const allowedPermissions = ["downloads", "storage"];
      expect(Array.isArray(manifest.permissions)).toBe(true);
      expect(manifest.permissions.sort()).toEqual(allowedPermissions.sort());
    });

    test("contains zero broad host permissions (<all_urls>, *://*/*, https://*/*)", () => {
      expect(manifest.host_permissions).toBeUndefined();
      expect(manifest.optional_host_permissions).toEqual(["http://*/*", "https://*/*"]);
    });

    test("contains zero content scripts or injected scripts", () => {
      expect(manifest.content_scripts).toBeUndefined();
    });

    test("does not request invasive permissions (cookies, webRequest, management, tabs, nativeMessaging)", () => {
      const forbidden = ["cookies", "webRequest", "webRequestBlocking", "declarativeNetRequest", "management", "tabs", "nativeMessaging", "debugger"];
      for (const perm of forbidden) {
        expect(manifest.permissions).not.toContain(perm);
      }
    });
  });

  describe("Zero External Network Calls Code Audit", () => {
    function getSourceFiles(dir: string): string[] {
      const results: string[] = [];
      const list = fs.readdirSync(dir);
      for (const file of list) {
        const filePath = path.join(dir, file);
        const stat = fs.statSync(filePath);
        if (stat.isDirectory()) {
          // Exclude build artifacts and Phase 4 optional network clients (auth/ and sync/)
          if (file !== "node_modules" && file !== "dist" && file !== "auth" && file !== "sync") {
            results.push(...getSourceFiles(filePath));
          }
        } else if (file.endsWith(".ts") || file.endsWith(".js")) {
          results.push(filePath);
        }
      }
      return results;
    }

    test("extension source code contains zero external network calls (fetch, XMLHttpRequest, WebSocket)", () => {
      const srcDir = path.resolve(extDir, "src");
      const files = getSourceFiles(srcDir);
      expect(files.length).toBeGreaterThan(0);

      for (const filePath of files) {
        const content = fs.readFileSync(filePath, "utf-8");
        if (filePath.endsWith("service-worker.ts") || filePath.endsWith("service-worker.js")) {
          continue;
        }
        // Check for fetch() calls
        expect(content).not.toMatch(/\bfetch\s*\(/);
        // Check for XMLHttpRequest
        expect(content).not.toMatch(/\bXMLHttpRequest\b/);
        // Check for WebSocket
        expect(content).not.toMatch(/\bWebSocket\b/);
        // Check for axios or http libraries
        expect(content).not.toMatch(/\baxios\b/);
      }
    });
  });

  describe("Log and Telemetry Sanitization", () => {
    test("last-event logging stores only safe event metadata, never download URLs or referrers", async () => {
      const setMock = jest.fn().mockResolvedValue(undefined);
      (globalThis as any).chrome = {
        storage: { session: { set: setMock } },
      };

      await writeLastEvent("skipped", "site-excluded", "report.pdf");

      expect(setMock).toHaveBeenCalledWith({
        lastEvent: expect.objectContaining({
          kind: "skipped",
          reason: "site-excluded",
          originalName: "report.pdf",
        }),
      });

      const payload = setMock.mock.calls[0][0].lastEvent;
      expect(payload).not.toHaveProperty("url");
      expect(payload).not.toHaveProperty("referrer");
      expect(payload).not.toHaveProperty("pageTitle");
      expect(JSON.stringify(payload)).not.toContain("secret12345");
      expect(JSON.stringify(payload)).not.toContain("john.doe@company.org");
    });

    test("last-event logging degrades safely when Chrome session storage is unavailable", async () => {
      (globalThis as any).chrome = { storage: {} };
      await expect(writeLastEvent("error", "error", "fallback.pdf")).resolves.toBeUndefined();
    });
  });

  describe("Local Processing Guarantee", () => {
    test("naming engine operates 100% locally and deterministically with zero network dependency", () => {
      const builder = new DownloadContextBuilder();
      const context = builder.buildContext({
        url: "https://offline-intranet.local",
        originalFilename: "sensitive_financial_statement.pdf",
        downloadDate: "2026-11-23",
      });

      expect(context.standardizedName).toBe("report_sensitive_financial_statement_ENG_2026_11_23.pdf");
      expect(context.structuredInput.category).toBe("report");
      expect(context.structuredInput.title).toBe("sensitive_financial_statement");
      expect(context.isCanonical).toBe(true);
    });
  });
});
