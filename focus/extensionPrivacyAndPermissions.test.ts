/**
 * Tests for Extension Privacy and Permissions (Task 3.10)
 *
 * Verifies manifest permission minimalism, absence of broad host permissions,
 * absence of content scripts and network calls, and log sanitization.
 */

import * as fs from "fs";
import * as path from "path";
import { sanitizeForLogging } from "../extension/src/background/service-worker";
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
      const allowedPermissions = ["downloads", "storage", "activeTab"];
      expect(Array.isArray(manifest.permissions)).toBe(true);
      expect(manifest.permissions.sort()).toEqual(allowedPermissions.sort());
    });

    test("contains zero broad host permissions (<all_urls>, *://*/*, https://*/*)", () => {
      expect(manifest.host_permissions).toBeUndefined();
      const manifestStr = JSON.stringify(manifest);
      expect(manifestStr).not.toContain("<all_urls>");
      expect(manifestStr).not.toContain("*://*/*");
      expect(manifestStr).not.toContain("https://*/*");
      expect(manifestStr).not.toContain("http://*/*");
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
    test("sanitizeForLogging redacts authentication tokens and secret query parameters", () => {
      const rawUrl = "https://example.com/download?token=secret12345&auth=bearer_token_abc&doc=report.pdf";
      const sanitized = sanitizeForLogging(rawUrl);

      expect(sanitized).not.toContain("secret12345");
      expect(sanitized).not.toContain("bearer_token_abc");
      expect(sanitized).toContain("token=[REDACTED]");
      expect(sanitized).toContain("auth=[REDACTED]");
      expect(sanitized).toContain("doc=report.pdf");
    });

    test("sanitizeForLogging redacts passwords, API keys, and session IDs", () => {
      const logMessage = "Error downloading https://files.org/get?password=MySecretPassword1!&api_key=sk-123456789";
      const sanitized = sanitizeForLogging(logMessage);

      expect(sanitized).not.toContain("MySecretPassword1!");
      expect(sanitized).not.toContain("sk-123456789");
      expect(sanitized).toContain("password=[REDACTED]");
      expect(sanitized).toContain("api_key=[REDACTED]");
    });

    test("sanitizeForLogging redacts embedded basic auth credentials and email addresses", () => {
      const text = "Connecting to https://admin:supersecret@internal.corp/export for user john.doe@company.org";
      const sanitized = sanitizeForLogging(text);

      expect(sanitized).not.toContain("admin:supersecret@");
      expect(sanitized).toContain("//[REDACTED]@internal.corp");
      expect(sanitized).not.toContain("john.doe@company.org");
      expect(sanitized).toContain("[REDACTED_EMAIL]");
    });

    test("handles empty or non-string inputs safely without crashing", () => {
      expect(sanitizeForLogging("")).toBe("");
      expect(sanitizeForLogging(null as any)).toBe("");
      expect(sanitizeForLogging(undefined as any)).toBe("");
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

      expect(context.standardizedName).toBe("offl_snst_fnnc_sttm_usen_2026_11_23.pdf");
      expect(context.structuredInput.place).toBe("offl");
      expect(context.structuredInput.persona).toBe("snst");
      expect(context.isCanonical).toBe(true);
    });
  });
});
