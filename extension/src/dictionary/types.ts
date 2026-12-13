/**
 * Types for the OpenPlate Site Dictionary.
 * Maps internet domains and hostnames to standardized, deterministic 3-4 character place codes.
 */

export interface SiteResolutionResult {
  /** The standardized place code (e.g. "gogl", "gthb") */
  placeCode: string;
  /** Origin of resolution: user custom mapping, built-in directory, or algorithmic consonant fallback */
  source: "custom" | "builtin" | "fallback";
  /** The specific domain key that matched (e.g. "google.com") */
  matchedDomain: string;
  /** The normalized hostname evaluated */
  normalizedHost: string;
}

export interface SiteDictionaryEntry {
  domain: string;
  code: string;
  description?: string;
  isCustom?: boolean;
}
