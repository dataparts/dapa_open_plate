/**
 * OpenPlate Context Detection Module (Spec 3.0 & Part 1 Browser Extension)
 *
 * PURE, SYNCHRONOUS MODULE — ZERO Network calls, ZERO DOM dependencies.
 * Extracts context from downloadItem and optional pageTitle:
 * detectContext(downloadItem, optionalPageTitle, userOverrides, injectedDate)
 * -> { site, extension, mime, category, title, creator?, confidence, reasons[], standardizedName, isCanonical }
 */

import {
  CATEGORIES,
  DEFAULT_CATEGORY,
  DEFAULT_LANGUAGE,
  EXTENSION_CATEGORY_MAP,
  FALLBACK_EXTENSION,
  PlateCategory,
} from "../../../src/engine/constants";
import {
  detectCategory,
  generateCode,
  normalizeLanguageCode,
  tokenize,
} from "../../../src/engine/rules";
import { generateDateCode, generatePlateName, parseFileName } from "../../../src/engine/generator";
import { decodeFileName } from "../../../src/engine/decoder";
import { validateOpenPlateName } from "../../../src/engine/validator";
import { ParsedFileName } from "../../../src/engine/types";
import { SITE_HINTS, SiteHint } from "../dictionary/siteHints";

export interface DownloadItemInput {
  url?: string;
  finalUrl?: string;
  referrer?: string;
  mime?: string;
  filename: string;
  id?: number;
}

export interface UserSiteOverride {
  category?: PlateCategory;
  creator?: string;
  title?: string;
}

export interface DetectedContextResult {
  site: string;
  extension: string;
  mime: string;
  category: PlateCategory;
  title: string;
  creator?: string;
  confidence: "High" | "Medium" | "Low";
  reasons: string[];
  standardizedName: string;
  isCanonical: boolean;
}

/**
 * Common double extensions that must not be split at the final dot.
 */
const DOUBLE_EXTENSIONS = [
  ".tar.gz",
  ".tar.bz2",
  ".tar.xz",
  ".tar.zst",
  ".user.js",
];

/**
 * Common CDN / Storage hosts where the referrer represents the real context.
 */
const CDN_HOST_PATTERNS = [
  /(^|\.)s3[.-][a-z0-9-]+\.amazonaws\.com$/i,
  /(^|\.)s3\.amazonaws\.com$/i,
  /(^|\.)storage\.googleapis\.com$/i,
  /(^|\.)blob\.core\.windows\.net$/i,
  /(^|\.)github-releases\.githubusercontent\.com$/i,
  /(^|\.)objects\.githubusercontent\.com$/i,
  /(^|\.)akamaihd\.net$/i,
  /(^|\.)cloudfront\.net$/i,
  /(^|\.)fastly\.net$/i,
  /(^|\.)cdn\.[a-z0-9-]+\.[a-z]+$/i,
];

/**
 * Known two-part public suffixes for accurate registrable domain extraction without network.
 */
const TWO_PART_TLDS = new Set([
  "co.uk",
  "org.uk",
  "gov.uk",
  "ac.uk",
  "me.uk",
  "com.au",
  "net.au",
  "org.au",
  "edu.au",
  "gov.au",
  "co.nz",
  "org.nz",
  "co.jp",
  "ne.jp",
  "ac.jp",
  "go.jp",
  "co.kr",
  "ne.kr",
  "com.br",
  "org.br",
  "gov.br",
  "co.in",
  "net.in",
  "org.in",
  "gen.in",
  "firm.in",
  "ind.in",
  "com.sg",
  "edu.sg",
  "gov.sg",
  "co.za",
  "org.za",
  "com.tr",
  "edu.tr",
  "com.mx",
  "org.mx",
  "appspot.com",
  "github.io",
  "pages.dev",
  "webflow.io",
  "vercel.app",
]);

/**
 * Standard MIME type to extension mapping.
 */
const MIME_TO_EXTENSION: Record<string, string> = {
  "application/pdf": "pdf",
  "text/csv": "csv",
  "text/plain": "txt",
  "application/json": "json",
  "application/zip": "zip",
  "application/x-zip-compressed": "zip",
  "application/x-tar": "tar",
  "application/gzip": "gz",
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/svg+xml": "svg",
  "image/gif": "gif",
  "audio/mpeg": "mp3",
  "audio/mp3": "mp3",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
  "audio/flac": "flac",
  "video/mp4": "mp4",
  "video/webm": "webm",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": "pptx",
};

/**
 * Extract the hostname from a URL, handling blob: and protocol-relative URLs.
 */
export function extractHostname(rawUrl?: string): string {
  if (!rawUrl || typeof rawUrl !== "string") return "";
  let clean = rawUrl.trim();
  if (!clean) return "";

  // For blob URLs (e.g. blob:https://billing.example.com/uuid)
  if (clean.startsWith("blob:")) {
    clean = clean.slice(5);
  }

  const lower = clean.toLowerCase();
  if (
    lower.startsWith("chrome-extension://") ||
    lower.startsWith("extension://") ||
    lower.startsWith("file://") ||
    lower.startsWith("about:") ||
    lower.startsWith("data:")
  ) {
    return "local";
  }

  try {
    if (clean.includes("://")) {
      const parsed = new URL(clean);
      return parsed.hostname.toLowerCase() || "local";
    }
    // Protocol-relative
    if (clean.startsWith("//")) {
      const parsed = new URL("https:" + clean);
      return parsed.hostname.toLowerCase() || "local";
    }
    // Bare hostname or path
    const candidate = clean.split("/")[0].split("?")[0].split("#")[0];
    const host = candidate.split(":")[0].toLowerCase();
    return /^[a-z0-9.-]+$/i.test(host) ? host : "local";
  } catch {
    return "local";
  }
}

/**
 * Extract the registrable domain from a hostname without splitting naively on dots.
 * Examples:
 *   sub.example.com -> example.com
 *   portal.sub.example.co.uk -> example.co.uk
 *   localhost -> localhost
 *   127.0.0.1 -> 127.0.0.1
 */
export function extractRegistrableDomain(hostnameOrUrl: string): string {
  const host = extractHostname(hostnameOrUrl).replace(/^\.+|\.+$/g, "");
  if (!host) return "local";

  // IP addresses and localhost
  if (host === "localhost" || /^(\d{1,3}\.){3}\d{1,3}$/.test(host) || host.includes(":")) {
    return host;
  }

  // Strip leading www.
  const cleanHost = host.startsWith("www.") ? host.slice(4) : host;
  const parts = cleanHost.split(".");
  if (parts.length <= 1) return cleanHost;

  // Check known two-part TLDs (e.g. co.uk, com.au)
  if (parts.length >= 3) {
    const twoPartSuffix = `${parts[parts.length - 2]}.${parts[parts.length - 1]}`;
    if (TWO_PART_TLDS.has(twoPartSuffix)) {
      return `${parts[parts.length - 3]}.${twoPartSuffix}`;
    }
  }

  // Standard domain: return second-to-last part + TLD
  return `${parts[parts.length - 2]}.${parts[parts.length - 1]}`;
}

/**
 * Check whether a hostname is a generic CDN or cloud storage endpoint.
 */
export function isCdnHost(hostname: string): boolean {
  if (!hostname) return false;
  return CDN_HOST_PATTERNS.some((p) => p.test(hostname));
}

/**
 * Extract extension cleanly, preserving recognized double extensions.
 */
export function extractFileExtension(filename: string, mime?: string): { extension: string; baseName: string } {
  const trimmed = filename ? filename.trim() : "";

  // Check double extensions first
  const lower = trimmed.toLowerCase();
  for (const doubleExt of DOUBLE_EXTENSIONS) {
    if (lower.endsWith(doubleExt)) {
      const ext = doubleExt.slice(1); // remove leading dot
      const baseName = trimmed.slice(0, trimmed.length - doubleExt.length);
      return { extension: ext, baseName };
    }
  }

  // Single extension
  const lastDot = trimmed.lastIndexOf(".");
  if (lastDot > 0 && lastDot < trimmed.length - 1) {
    const candidate = trimmed.slice(lastDot + 1).toLowerCase();
    // Valid alphanumeric extension (1 to 8 chars)
    if (/^[a-z0-9]{1,8}$/.test(candidate)) {
      const baseName = trimmed.slice(0, lastDot);
      return { extension: candidate, baseName };
    }
  }

  // Fallback to MIME map if no extension in filename
  if (mime) {
    const cleanMime = mime.trim().toLowerCase().split(";")[0];
    if (MIME_TO_EXTENSION[cleanMime]) {
      return { extension: MIME_TO_EXTENSION[cleanMime], baseName: trimmed };
    }
  }

  return { extension: FALLBACK_EXTENSION, baseName: trimmed };
}

/**
 * Clean original filename base name, stripping duplicate counters, boilerplate, and hashes.
 */
export function cleanTitleBaseName(baseName: string): string {
  if (!baseName || typeof baseName !== "string") return "file";

  let cleaned = baseName.trim();

  // Strip "Copy of " or "Copy (1) of " prefix
  cleaned = cleaned.replace(/^copy\s+(?:\(\d+\)\s+)?of\s+/i, "");

  // Handle standard "Screenshot (1234)" or "Screenshot 1234" pattern by extracting the counter
  const screenshotMatch = cleaned.match(/^screenshot\s*\(?(\d+)\)?$/i);
  if (screenshotMatch) {
    return screenshotMatch[1];
  }

  // Strip duplicate counter at end: " (1)", " (2)", " - 1", " - 2"
  cleaned = cleaned.replace(/\s*\(\d+\)$/, "");
  cleaned = cleaned.replace(/[\s_-]+1$/, "");

  // Strip trailing long hex hashes or UUIDs (e.g. _a1b2c3d4e5f6, -550e8400-e29b)
  cleaned = cleaned.replace(/[-_][0-9a-f]{8,}(?:-[0-9a-f]{4,})*$/i, "");

  // Strip trailing long digit sequences (e.g. _1712345678901)
  cleaned = cleaned.replace(/[-_]\d{8,}$/, "");

  // Clean trailing punctuation
  cleaned = cleaned.replace(/[-_.\s]+$/, "").trim();

  return cleaned || "file";
}

/**
 * Main Context Detection Function (Pure & Synchronous)
 */
export function detectContext(
  downloadItem: DownloadItemInput,
  optionalPageTitle?: string,
  userOverrides: Record<string, UserSiteOverride> = {},
  injectedDate: Date | string = new Date()
): DetectedContextResult {
  const reasons: string[] = [];

  // 1. Determine Site (Registrable domain)
  // CDN host must NOT win over referrer
  const downloadUrl = downloadItem.finalUrl || downloadItem.url || "";
  const downloadHost = extractHostname(downloadUrl);
  const referrerHost = extractHostname(downloadItem.referrer);

  let site: string;
  if (referrerHost && (isCdnHost(downloadHost) || !downloadHost)) {
    site = extractRegistrableDomain(referrerHost);
    reasons.push(`Referrer ${referrerHost} used as source site (CDN download bypass)`);
  } else if (referrerHost && downloadHost) {
    // If referrer is available and download host is different, prefer referrer if download host is CDN
    if (isCdnHost(downloadHost)) {
      site = extractRegistrableDomain(referrerHost);
      reasons.push(`Referrer ${referrerHost} preferred over CDN host ${downloadHost}`);
    } else {
      site = extractRegistrableDomain(downloadHost);
      reasons.push(`Site identified as ${site}`);
    }
  } else if (downloadHost) {
    site = extractRegistrableDomain(downloadHost);
    reasons.push(`Site identified as ${site}`);
  } else {
    site = "local";
    reasons.push("No download origin host; local source assigned");
  }

  // 2. Determine Extension & MIME
  const mime = (downloadItem.mime || "").toLowerCase().split(";")[0].trim();

  // 0. If filename is already valid Spec 3.0 format, preserve its structured fields directly
  const validation = validateOpenPlateName(downloadItem.filename);
  if (validation.isValid) {
    const decoded = decodeFileName(downloadItem.filename);
    if (decoded) {
      reasons.push("Filename already satisfies OpenPlate Spec 3.0; preserved");
      return {
        site,
        extension: decoded.extension,
        mime,
        category: decoded.category as PlateCategory,
        title: decoded.title,
        creator: decoded.creatorOrEvent,
        confidence: "High",
        reasons,
        standardizedName: downloadItem.filename,
        isCanonical: true,
      };
    }
  }

  const { extension, baseName } = extractFileExtension(downloadItem.filename, mime);
  if (extension !== FALLBACK_EXTENSION) {
    reasons.push(`Extension .${extension} determined from filename or MIME`);
  } else {
    reasons.push(`No extension detected; using default .${FALLBACK_EXTENSION}`);
  }

  // 3. Clean Title & Extract Tokens
  const cleanedBase = cleanTitleBaseName(baseName);
  let rawTokens = tokenize(cleanedBase);

  // If filename had no usable tokens, check approved optionalPageTitle
  if (rawTokens.length === 0 && optionalPageTitle && optionalPageTitle.trim().length > 0) {
    rawTokens = tokenize(optionalPageTitle);
    reasons.push("Fallback to approved page title tokens");
  }

  // 4. Determine Category with Strict Priority Hierarchy:
  // Priority: 1. User override -> 2. Filename keyword -> 3. Site hint -> 4. MIME/extension fallback -> 5. Engine default
  const userOverride = userOverrides[site];
  const siteHint: SiteHint | undefined = SITE_HINTS[site];

  let chosenCategory: PlateCategory;
  let remainingTitleTokens = rawTokens;
  let creator: string | undefined = undefined;
  let categoryRuleApplied: "user_override" | "keyword" | "site_hint" | "extension_fallback" | "default";

  // Check filename keywords via shared engine
  const keywordResult = detectCategory(rawTokens, extension);

  if (userOverride?.creator) {
    creator = userOverride.creator;
    reasons.push(`User creator override: '${creator}'`);
  }

  if (userOverride?.category && CATEGORIES.includes(userOverride.category)) {
    chosenCategory = userOverride.category;
    categoryRuleApplied = "user_override";
    reasons.push(`User per-site override applied for ${site}: category '${chosenCategory}'`);
  } else if (keywordResult.appliedRule === "category_keyword") {
    chosenCategory = keywordResult.category;
    remainingTitleTokens = keywordResult.remainingTokens;
    categoryRuleApplied = "keyword";
    reasons.push(`Category '${chosenCategory}' detected from keyword in filename`);
    // Site hint creator slug applies if present and user didn't override
    if (siteHint?.creator && !creator) {
      creator = siteHint.creator;
      reasons.push(`Creator '${creator}' applied from site hint for ${site}`);
    }
  } else if (siteHint?.category && CATEGORIES.includes(siteHint.category)) {
    chosenCategory = siteHint.category;
    categoryRuleApplied = "site_hint";
    reasons.push(`Site hint for ${site} mapped category to '${chosenCategory}'`);
    if (siteHint.creator && !creator) {
      creator = siteHint.creator;
      reasons.push(`Creator '${creator}' applied from site hint for ${site}`);
    }
  } else if (
    EXTENSION_CATEGORY_MAP[extension] ||
    (["tar.gz", "tar.bz2", "tar.xz", "tar.zst"].includes(extension) ? "archive" : undefined)
  ) {
    chosenCategory =
      EXTENSION_CATEGORY_MAP[extension] ||
      (["tar.gz", "tar.bz2", "tar.xz", "tar.zst"].includes(extension) ? "archive" : DEFAULT_CATEGORY);
    categoryRuleApplied = "extension_fallback";
    reasons.push(`Extension .${extension} mapped to default category '${chosenCategory}'`);
  } else {
    chosenCategory = DEFAULT_CATEGORY;
    categoryRuleApplied = "default";
    reasons.push(`No category keyword matched; default category '${DEFAULT_CATEGORY}' applied`);
  }

  // Allow user override for title if specified
  let finalTitle: string;
  if (userOverride?.title) {
    finalTitle = userOverride.title.trim();
    reasons.push(`User title override applied: '${finalTitle}'`);
  } else {
    const formattedTokens = remainingTitleTokens.map(generateCode).filter(Boolean);
    finalTitle = formattedTokens.length > 0 ? formattedTokens.join("_") : "file";
  }

  // 5. Determine Confidence:
  // - High: User override, OR (site hint AND keyword match), OR (keyword match AND matching/compatible extension), OR strong keyword match (invoice, ticket, report, statement, receipt, bill)
  let confidence: "High" | "Medium" | "Low";
  if (categoryRuleApplied === "user_override") {
    confidence = "High";
  } else if (categoryRuleApplied === "keyword" && siteHint) {
    confidence = "High";
  } else if (
    categoryRuleApplied === "keyword" &&
    (EXTENSION_CATEGORY_MAP[extension] === chosenCategory || ["invoice", "ticket", "report"].includes(chosenCategory))
  ) {
    confidence = "High";
  } else if (categoryRuleApplied === "keyword" || categoryRuleApplied === "site_hint") {
    confidence = "Medium";
  } else {
    confidence = "Low";
  }

  // 6. Generate Standardized OpenPlate Filename
  const parsed: ParsedFileName = {
    category: chosenCategory,
    title: finalTitle,
    creatorOrEvent: creator,
    titleTokens: remainingTitleTokens,
    extension,
    description: finalTitle,
    descriptionTokens: remainingTitleTokens,
    place: chosenCategory,
    persona: remainingTitleTokens.length > 0 ? remainingTitleTokens[0] : "",
    purpose: remainingTitleTokens.length > 1 ? remainingTitleTokens[1] : "",
    extras: remainingTitleTokens.length > 2 ? remainingTitleTokens.slice(2) : [],
  };

  const standardizedName = generatePlateName(parsed, injectedDate, DEFAULT_LANGUAGE);
  const isCanonical = !userOverride;

  return {
    site,
    extension,
    mime,
    category: chosenCategory,
    title: finalTitle,
    creator,
    confidence,
    reasons,
    standardizedName,
    isCanonical,
  };
}
