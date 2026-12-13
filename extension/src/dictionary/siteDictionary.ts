/**
 * OpenPlate Site Dictionary (Task 3.4)
 *
 * Provides deterministic mapping from web domains/hostnames to standardized place abbreviations.
 * Supports:
 * - Built-in dictionary per SPEC.md (e.g. google.com -> gogl)
 * - User-editable custom overrides
 * - Fallback to deterministic consonant reduction
 *
 * NOTE: Does NOT include keyword rules (deferred to Task 3.5).
 */

import { DEFAULT_SITE_MAPPINGS } from "./defaultSites";
import { SiteDictionaryEntry, SiteResolutionResult } from "./types";
import { consonantReduce, sanitizeWord } from "../../../src/engine/rules";

export class SiteDictionary {
  private customMappings: Map<string, string>;

  constructor(initialCustomMappings?: Record<string, string>) {
    this.customMappings = new Map<string, string>();
    if (initialCustomMappings) {
      for (const [domain, code] of Object.entries(initialCustomMappings)) {
        this.setCustomMapping(domain, code);
      }
    }
  }

  /**
   * Normalizes a raw URL or domain string to a clean, lowercased hostname without www.
   */
  public normalizeDomain(rawUrlOrHost: string): string {
    if (!rawUrlOrHost || typeof rawUrlOrHost !== "string") {
      return "";
    }

    let input = rawUrlOrHost.trim().toLowerCase();

    // If protocol is missing, prepend https:// temporarily for URL parsing if it looks like a URL with path
    try {
      if (input.includes("://")) {
        const parsed = new URL(input);
        input = parsed.hostname;
      } else {
        // Strip path, query, hash if present
        input = input.split("/")[0].split("?")[0].split("#")[0];
      }
    } catch {
      // Fallback: strip manual path
      input = input.split("/")[0].split("?")[0].split("#")[0];
    }

    // Strip port if present (e.g. localhost:8080)
    input = input.split(":")[0];

    // Strip leading www.
    if (input.startsWith("www.")) {
      input = input.slice(4);
    }

    return input.trim();
  }

  /**
   * Extracts the primary domain label for algorithmic fallback.
   * Examples:
   *   "subdomain.example.com" -> "example"
   *   "example.co.uk" -> "example"
   *   "mycompany.org" -> "mycompany"
   *   "localhost" -> "localhost"
   */
  public extractPrimaryDomainLabel(hostname: string): string {
    const clean = this.normalizeDomain(hostname);
    if (!clean) return "site";

    const parts = clean.split(".");
    if (parts.length <= 1) {
      return parts[0] || "site";
    }

    // Handle common two-part TLDs (e.g. co.uk, com.au, gov.uk)
    const secondLevelTlds = new Set(["co", "com", "gov", "org", "edu", "net"]);
    if (parts.length >= 3 && secondLevelTlds.has(parts[parts.length - 2])) {
      return parts[parts.length - 3] || parts[0];
    }

    // Standard domain: return second-to-last part
    return parts[parts.length - 2] || parts[0];
  }

  /**
   * Validates a candidate place code.
   * Must be 3 to 4 characters, lowercase alphanumeric.
   */
  public isValidPlaceCode(code: string): boolean {
    if (!code || typeof code !== "string") return false;
    const clean = code.trim().toLowerCase();
    return /^[a-z0-9]{3,4}$/.test(clean);
  }

  /**
   * Resolves a domain to its deterministic 3-4 letter place code.
   */
  public resolve(rawUrlOrHost: string): SiteResolutionResult {
    const normalizedHost = this.normalizeDomain(rawUrlOrHost);

    if (!normalizedHost) {
      return {
        placeCode: "site",
        source: "fallback",
        matchedDomain: "",
        normalizedHost: "",
      };
    }

    // 1. Check Custom Mappings (Exact match, then parent domain)
    const customMatch = this.findMatchingEntry(normalizedHost, this.customMappings);
    if (customMatch) {
      return {
        placeCode: customMatch.code,
        source: "custom",
        matchedDomain: customMatch.domain,
        normalizedHost,
      };
    }

    // 2. Check Built-in Mappings
    const builtinMap = new Map<string, string>(Object.entries(DEFAULT_SITE_MAPPINGS));
    const builtinMatch = this.findMatchingEntry(normalizedHost, builtinMap);
    if (builtinMatch) {
      return {
        placeCode: builtinMatch.code,
        source: "builtin",
        matchedDomain: builtinMatch.domain,
        normalizedHost,
      };
    }

    // 3. Fallback: Deterministic consonant reduction on the primary domain label
    const primaryLabel = this.extractPrimaryDomainLabel(normalizedHost);
    const sanitized = sanitizeWord(primaryLabel);
    let fallbackCode = consonantReduce(sanitized);

    // Ensure valid 3-4 character length
    if (fallbackCode.length < 3) {
      fallbackCode = (fallbackCode + "site").slice(0, 4);
    } else if (fallbackCode.length > 4) {
      fallbackCode = fallbackCode.slice(0, 4);
    }

    return {
      placeCode: fallbackCode,
      source: "fallback",
      matchedDomain: normalizedHost,
      normalizedHost,
    };
  }

  /**
   * Helper to check exact match or parent domain match (e.g. docs.google.com -> google.com).
   */
  private findMatchingEntry(
    normalizedHost: string,
    mappings: Map<string, string>
  ): { domain: string; code: string } | null {
    // Exact match
    if (mappings.has(normalizedHost)) {
      return { domain: normalizedHost, code: mappings.get(normalizedHost)! };
    }

    // Hierarchical parent domain check (e.g. sub.domain.com -> domain.com)
    const parts = normalizedHost.split(".");
    for (let i = 1; i < parts.length - 1; i++) {
      const parent = parts.slice(i).join(".");
      if (mappings.has(parent)) {
        return { domain: parent, code: mappings.get(parent)! };
      }
    }

    return null;
  }

  // ---------------------------------------------------------------------------
  // Editable Mapping Management (CRUD)
  // ---------------------------------------------------------------------------

  public setCustomMapping(domain: string, code: string): boolean {
    const cleanDomain = this.normalizeDomain(domain);
    const cleanCode = code.trim().toLowerCase();

    if (!cleanDomain || !this.isValidPlaceCode(cleanCode)) {
      return false;
    }

    this.customMappings.set(cleanDomain, cleanCode);
    return true;
  }

  public removeCustomMapping(domain: string): boolean {
    const cleanDomain = this.normalizeDomain(domain);
    return this.customMappings.delete(cleanDomain);
  }

  public getCustomMapping(domain: string): string | undefined {
    const cleanDomain = this.normalizeDomain(domain);
    return this.customMappings.get(cleanDomain);
  }

  public getCustomMappingsObject(): Record<string, string> {
    const result: Record<string, string> = {};
    for (const [domain, code] of this.customMappings.entries()) {
      result[domain] = code;
    }
    return result;
  }

  public resetCustomMappings(): void {
    this.customMappings.clear();
  }

  public getAllEntries(): SiteDictionaryEntry[] {
    const entries: SiteDictionaryEntry[] = [];

    // Custom entries
    for (const [domain, code] of this.customMappings.entries()) {
      entries.push({ domain, code, isCustom: true });
    }

    // Built-in entries (if not overridden by custom)
    for (const [domain, code] of Object.entries(DEFAULT_SITE_MAPPINGS)) {
      if (!this.customMappings.has(domain)) {
        entries.push({ domain, code, isCustom: false });
      }
    }

    return entries;
  }
}

/** Global default site dictionary singleton */
export const defaultSiteDictionary = new SiteDictionary();
