/**
 * OpenPlate Extension Storage & Preference Types (Part 1 Browser Extension)
 */

import { PlateCategory } from "../../../src/engine/constants";

export type FilenameConflictAction = "uniquify" | "prompt";

/**
 * Download Naming Modes:
 * - "ask": "Ask me each time" (Core default).
 * - "auto": "Auto-rename when confident" (Renames only when confidence is High; otherwise behaves as Ask).
 * - "off": "Off" (Disable renaming).
 * Legacy aliases: "suggest" -> "ask", "pause" -> "off", "keep_original" -> "off".
 */
export type DownloadNamingMode = "ask" | "auto" | "off" | "suggest" | "pause" | "keep_original";

export type DateFormatPreference = "YYYY_MM_DD" | "YYYYMMDD";

/**
 * Custom Naming Preferences
 */
export interface CustomNamingPreferences {
  customAbbreviations: Record<string, string>;
  language: string;
  dateFormat: DateFormatPreference;
  includePurpose: boolean;
  includeExtras: boolean;
  includeLanguage: boolean;
  includeDate: boolean;
  placeOverride?: string;
  personaOverride?: string;
  purposeOverride?: string;
}

export const DEFAULT_NAMING_PREFERENCES: CustomNamingPreferences = {
  customAbbreviations: {},
  language: "ENG",
  dateFormat: "YYYY_MM_DD",
  includePurpose: true,
  includeExtras: true,
  includeLanguage: true,
  includeDate: true,
};

/**
 * Per-site memory override saved in chrome.storage.local
 */
export interface UserSiteOverride {
  category?: PlateCategory;
  creator?: string;
  title?: string;
  mode?: DownloadNamingMode;
}

/**
 * Per-Site Configuration
 */
export interface SiteSpecificConfig {
  mode?: DownloadNamingMode;
  category?: PlateCategory;
  creator?: string;
  customPlace?: string;
  customPersona?: string;
  customPurpose?: string;
}

/**
 * History record shape identical to the website's unified history model
 */
export interface StandardizationHistoryRecord {
  id: string;
  rawName: string;
  standardizedName: string;
  domain: string;
  timestamp: string;
  createdAt?: string;
  mode: string;
  isCanonical: boolean;
}

/**
 * Pending Download Confirmation State (stored in chrome.storage.session)
 */
export interface PendingDownloadRecord {
  id: string;
  downloadId: number;
  url: string;
  originalFilename: string;
  suggestedFilename: string;
  currentEditedFilename: string;
  domain: string;
  category: PlateCategory;
  title: string;
  creator?: string;
  confidence: "High" | "Medium" | "Low";
  reasons: string[];
  status: "pending" | "confirmed" | "customized" | "cancelled" | "timeout";
  createdAt: string;
  batchCount?: number;
}

export type DownloadConfirmationRequest = PendingDownloadRecord;

/**
 * Extension Authentication Session
 */
export interface ExtensionAuthSession {
  token: string;
  expiresAt: string;
  user: {
    id: string;
    email: string;
    name?: string | null;
    authProvider: string;
  };
}

export interface ExtensionSettings {
  /** Global download naming mode (default: "ask") */
  globalMode: DownloadNamingMode;
  /** Browser download conflict behavior (uniquify or prompt; never overwrite) */
  conflictAction: FilenameConflictAction;
  /** Whether to intercept ambient browser downloads in background */
  interceptAmbientDownloads: boolean;
  /** Global custom naming preferences */
  preferences: CustomNamingPreferences;
  /** User-defined custom site mappings */
  customSites: Record<string, string>;
  /** Per-site specific configurations */
  siteSettings: Record<string, SiteSpecificConfig>;
  /** Per-site memory overrides (chrome.storage.local) */
  siteOverrides: Record<string, UserSiteOverride>;
  /** User excluded sites / domains */
  excludedSites: string[];
  /** Sites where user opted into smart-context (page title) */
  smartContextSites?: string[];
  /** Opt-in to include executable/installer files (default: false) */
  includeExecutables: boolean;
  /** Hard timeout in seconds for Ask-mode prompts (default: 20s, 10-60s) */
  timeoutSeconds: number;
  /** Timeout fallback behavior (default: "cancel" — never silently download original) */
  fallbackAction: "cancel" | "rename";
  /** Recent standardizations performed in extension */
  recentStandardizations: StandardizationHistoryRecord[];
  /** Active pending confirmation request if any */
  activeConfirmation?: PendingDownloadRecord | null;
  /** Optional authenticated account session */
  authSession?: ExtensionAuthSession | null;
  /** Whether cloud history sync is enabled (default: false / opt-in) */
  syncEnabled?: boolean;
  /** Timestamp of last successful history sync */
  lastSyncTimestamp?: string;
}

export const DEFAULT_EXTENSION_SETTINGS: ExtensionSettings = {
  globalMode: "ask",
  conflictAction: "uniquify",
  interceptAmbientDownloads: true,
  preferences: { ...DEFAULT_NAMING_PREFERENCES },
  customSites: {},
  siteSettings: {},
  siteOverrides: {},
  excludedSites: [],
  smartContextSites: [],
  includeExecutables: false,
  timeoutSeconds: 20,
  fallbackAction: "cancel",
  recentStandardizations: [],
  activeConfirmation: null,
  authSession: null,
  syncEnabled: false,
};
