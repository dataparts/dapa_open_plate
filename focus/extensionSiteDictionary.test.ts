/**
 * Tests for OpenPlate Site Dictionary (Task 3.4)
 */

import { SiteDictionary } from "../extension/src/dictionary/siteDictionary";
import { DEFAULT_SITE_MAPPINGS } from "../extension/src/dictionary/defaultSites";

describe("Phase 3, Task 3.4 — Site Dictionary", () => {
  let dictionary: SiteDictionary;

  beforeEach(() => {
    dictionary = new SiteDictionary();
  });

  describe("Domain Normalization", () => {
    test("normalizes full URLs with paths and protocols to clean hostnames", () => {
      expect(dictionary.normalizeDomain("https://drive.google.com/drive/my-drive")).toBe("drive.google.com");
      expect(dictionary.normalizeDomain("http://github.com/org/repo?query=1#hash")).toBe("github.com");
    });

    test("strips leading www. prefix and trailing slashes", () => {
      expect(dictionary.normalizeDomain("www.nytimes.com/")).toBe("nytimes.com");
      expect(dictionary.normalizeDomain("https://www.google.com/")).toBe("google.com");
    });

    test("strips ports and converts to lowercase", () => {
      expect(dictionary.normalizeDomain("InternalPortal.Corp:8080/path")).toBe("internalportal.corp");
    });
  });

  describe("Built-in Mappings", () => {
    test("resolves canonical SPEC.md overrides correctly", () => {
      const googleRes = dictionary.resolve("google.com");
      expect(googleRes.placeCode).toBe("gogl");
      expect(googleRes.source).toBe("builtin");

      const driveRes = dictionary.resolve("https://drive.google.com/document");
      expect(driveRes.placeCode).toBe("gogl");
      expect(driveRes.source).toBe("builtin");
    });

    test("resolves recognized developer and productivity platforms", () => {
      expect(dictionary.resolve("github.com").placeCode).toBe("gthb");
      expect(dictionary.resolve("microsoft.com").placeCode).toBe("msft");
      expect(dictionary.resolve("slack.com").placeCode).toBe("slck");
      expect(dictionary.resolve("chase.com").placeCode).toBe("chse");
      expect(dictionary.resolve("dropbox.com").placeCode).toBe("drpb");
    });

    test("resolves subdomains via parent domain hierarchy", () => {
      // Subdomain of github.com not explicitly in table matches github.com
      const subRes = dictionary.resolve("raw.githubusercontent.com");
      // If not in table, fallback algorithm works
      expect(subRes.placeCode).toBeDefined();

      const subGoogle = dictionary.resolve("subdomain.google.com");
      expect(subGoogle.placeCode).toBe("gogl");
      expect(subGoogle.source).toBe("builtin");
    });
  });

  describe("Custom Mappings (Editable)", () => {
    test("allows setting, reading, and removing custom domain mappings", () => {
      expect(dictionary.setCustomMapping("portal.mybank.internal", "mbnk")).toBe(true);

      const resolved = dictionary.resolve("portal.mybank.internal");
      expect(resolved.placeCode).toBe("mbnk");
      expect(resolved.source).toBe("custom");

      // Custom mapping takes precedence over built-in
      dictionary.setCustomMapping("google.com", "mygg");
      expect(dictionary.resolve("google.com").placeCode).toBe("mygg");

      // Removing custom mapping restores built-in
      expect(dictionary.removeCustomMapping("google.com")).toBe(true);
      expect(dictionary.resolve("google.com").placeCode).toBe("gogl");
    });

    test("rejects invalid place codes for custom mappings", () => {
      // Must be 3-4 alphanumeric characters
      expect(dictionary.setCustomMapping("test.com", "tooshort")).toBe(false);
      expect(dictionary.setCustomMapping("test.com", "ab")).toBe(false);
      expect(dictionary.setCustomMapping("test.com", "bad!")).toBe(false);
      expect(dictionary.setCustomMapping("test.com", "good")).toBe(true);
    });

    test("resets custom mappings cleanly", () => {
      dictionary.setCustomMapping("custom1.com", "cst1");
      dictionary.setCustomMapping("custom2.com", "cst2");
      expect(Object.keys(dictionary.getCustomMappingsObject()).length).toBe(2);

      dictionary.resetCustomMappings();
      expect(Object.keys(dictionary.getCustomMappingsObject()).length).toBe(0);
    });
  });

  describe("Deterministic Fallback Resolution", () => {
    test("applies conservative 4-character consonant reduction for unknown domains", () => {
      // 'example.com' -> primary label 'example' -> consonant reduction 'exmp'
      const exRes = dictionary.resolve("https://example.com");
      expect(exRes.placeCode).toBe("exmp");
      expect(exRes.source).toBe("fallback");

      // 'fidelity.com' is built-in ('fdlt')
      expect(dictionary.resolve("fidelity.com").placeCode).toBe("fdlt");

      // 'cnn.com' -> primary label 'cnn' (length <= 4) -> 'cnn' padded to valid 3-4 chars -> 'cnn'
      expect(dictionary.resolve("cnn.com").placeCode).toBe("cnn");
    });
  });

  describe("Scope Boundary", () => {
    test("confirms keyword rules from Task 3.5 are NOT present in Task 3.4 dictionary", () => {
      // Task 3.4 is strictly domain/site resolution, no filename keyword classification
      expect((dictionary as any).matchKeywords).toBeUndefined();
      expect((dictionary as any).keywordDictionary).toBeUndefined();
    });
  });
});
