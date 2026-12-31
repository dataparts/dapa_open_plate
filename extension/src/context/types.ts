/**
 * Types for OpenPlate Download Context Builder (Tasks 3.3, 3.5, 3.8)
 */

import { SiteResolutionResult } from "../dictionary/types";
import { StructuredPlateInput, TransformationTrace } from "../../../src/engine/types";
import { CustomNamingPreferences, SiteSpecificConfig } from "../storage/types";
import { KeywordMatchResult } from "../dictionary/keywordRules";

export interface DownloadContextInput {
  /** Full URL of the download source or page */
  url?: string;
  /** Explicit website domain if URL is not provided */
  domain?: string;
  /** Original/raw filename suggested by server or browser (e.g. "invoice_october.pdf") */
  originalFilename?: string;
  /** Approved page metadata: title */
  pageTitle?: string;
  /** Approved page metadata: key-value dictionary (e.g. meta tags) */
  pageMetadata?: Record<string, string>;
  /** File extension override */
  fileExtension?: string;
  /** User language preference */
  userLanguage?: string;
  /** Logical download date */
  downloadDate?: Date | string;
  /** Custom site mappings */
  customSites?: Record<string, string>;
  /** Optional custom naming preferences (Task 3.8) */
  preferences?: CustomNamingPreferences;
  /** Optional site-specific configuration (Task 3.6 / 3.8) */
  siteConfig?: SiteSpecificConfig;
}

export interface ExtractedDownloadContext {
  /** Raw inputs used for context building */
  rawInput: DownloadContextInput;
  /** Domain resolution details */
  domainResolution: SiteResolutionResult;
  /** Structured components conforming to OpenPlate engine */
  structuredInput: StructuredPlateInput;
  /** Deterministic standardized filename per SPEC.md or customized preferences */
  standardizedName: string;
  /** Full transformation audit trace */
  trace: TransformationTrace;
  /** Whether the generated name conforms strictly to the canonical standard without custom overrides */
  isCanonical: boolean;
  /** Document category recognized by keyword rules (if any) */
  keywordCategory?: KeywordMatchResult | null;
}
