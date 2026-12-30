/**
 * OpenPlate Extension Storage Abstraction (Part 1 Browser Extension)
 *
 * Provides typed access to:
 * - chrome.storage.sync: user settings, preferences, excluded sites.
 * - chrome.storage.local: standardization history, per-site memory overrides, auth tokens.
 * - chrome.storage.session: transient pending download confirmations (with memory fallback).
 */

import {
  CustomNamingPreferences,
  DEFAULT_EXTENSION_SETTINGS,
  DEFAULT_NAMING_PREFERENCES,
  DownloadNamingMode,
  ExtensionAuthSession,
  ExtensionSettings,
  PendingDownloadRecord,
  SiteSpecificConfig,
  StandardizationHistoryRecord,
  UserSiteOverride,
} from "./types";

export class ExtensionStorageService {
  private inMemoryFallback: ExtensionSettings;
  private inMemorySession: Map<string, PendingDownloadRecord>;

  constructor(initialSettings?: Partial<ExtensionSettings>) {
    this.inMemoryFallback = {
      ...DEFAULT_EXTENSION_SETTINGS,
      ...(initialSettings || {}),
      preferences: {
        ...DEFAULT_NAMING_PREFERENCES,
        ...(initialSettings?.preferences || {}),
        customAbbreviations: { ...(initialSettings?.preferences?.customAbbreviations || {}) },
      },
      customSites: { ...(initialSettings?.customSites || {}) },
      siteSettings: { ...(initialSettings?.siteSettings || {}) },
      siteOverrides: { ...(initialSettings?.siteOverrides || {}) },
      excludedSites: [...(initialSettings?.excludedSites || [])],
      recentStandardizations: [...(initialSettings?.recentStandardizations || [])],
      activeConfirmation: initialSettings?.activeConfirmation || null,
    };
    this.inMemorySession = new Map<string, PendingDownloadRecord>();
  }

  private hasChromeStorage(): boolean {
    return (
      typeof chrome !== "undefined" &&
      Boolean(chrome.storage) &&
      Boolean(chrome.storage.sync || chrome.storage.local)
    );
  }

  private hasChromeSessionStorage(): boolean {
    return (
      typeof chrome !== "undefined" &&
      Boolean((chrome.storage as any)?.session)
    );
  }

  /**
   * Normalize mode to canonical "ask" | "auto" | "off".
   */
  public normalizeMode(mode?: string): "ask" | "auto" | "off" {
    if (!mode) return "ask";
    const lower = mode.toLowerCase();
    if (lower === "auto") return "auto";
    if (lower === "off" || lower === "pause" || lower === "keep_original") return "off";
    return "ask"; // "ask" or legacy "suggest"
  }

  /**
   * Retrieves the full extension settings.
   */
  public async getSettings(): Promise<ExtensionSettings> {
    if (!this.hasChromeStorage()) {
      return {
        ...this.inMemoryFallback,
        globalMode: this.normalizeMode(this.inMemoryFallback.globalMode),
        preferences: {
          ...this.inMemoryFallback.preferences,
          customAbbreviations: { ...this.inMemoryFallback.preferences.customAbbreviations },
        },
        customSites: { ...this.inMemoryFallback.customSites },
        siteSettings: { ...this.inMemoryFallback.siteSettings },
        siteOverrides: { ...this.inMemoryFallback.siteOverrides },
        excludedSites: [...this.inMemoryFallback.excludedSites],
        recentStandardizations: [...this.inMemoryFallback.recentStandardizations],
      };
    }

    try {
      const syncData = await chrome.storage.sync.get([
        "globalMode",
        "conflictAction",
        "interceptAmbientDownloads",
        "preferences",
        "customSites",
        "siteSettings",
        "excludedSites",
        "smartContextSites",
        "includeExecutables",
        "timeoutSeconds",
        "fallbackAction",
        "syncEnabled",
      ]);

      const localData = await chrome.storage.local.get([
        "recentStandardizations",
        "activeConfirmation",
        "siteOverrides",
        "authSession",
        "lastSyncTimestamp",
      ]);

      return {
        globalMode: this.normalizeMode(syncData.globalMode || DEFAULT_EXTENSION_SETTINGS.globalMode),
        conflictAction: syncData.conflictAction || DEFAULT_EXTENSION_SETTINGS.conflictAction,
        interceptAmbientDownloads:
          typeof syncData.interceptAmbientDownloads === "boolean"
            ? syncData.interceptAmbientDownloads
            : DEFAULT_EXTENSION_SETTINGS.interceptAmbientDownloads,
        preferences: {
          ...DEFAULT_NAMING_PREFERENCES,
          ...(syncData.preferences || {}),
          customAbbreviations: { ...(syncData.preferences?.customAbbreviations || {}) },
        },
        customSites: syncData.customSites || {},
        siteSettings: syncData.siteSettings || {},
        siteOverrides: localData.siteOverrides || {},
        excludedSites: syncData.excludedSites || [],
        smartContextSites: syncData.smartContextSites || [],
        includeExecutables: Boolean(syncData.includeExecutables),
        timeoutSeconds: typeof syncData.timeoutSeconds === "number" ? syncData.timeoutSeconds : 20,
        fallbackAction: syncData.fallbackAction === "rename" ? "rename" : "cancel",
        recentStandardizations: localData.recentStandardizations || [],
        activeConfirmation: localData.activeConfirmation || null,
        authSession: localData.authSession || null,
        syncEnabled: typeof syncData.syncEnabled === "boolean" ? syncData.syncEnabled : false,
        lastSyncTimestamp: localData.lastSyncTimestamp || undefined,
      };
    } catch {
      return {
        ...this.inMemoryFallback,
        globalMode: this.normalizeMode(this.inMemoryFallback.globalMode),
      };
    }
  }

  /**
   * Updates partial extension settings.
   */
  public async saveSettings(partial: Partial<ExtensionSettings>): Promise<ExtensionSettings> {
    if (!this.hasChromeStorage()) {
      this.inMemoryFallback = {
        ...this.inMemoryFallback,
        ...partial,
        preferences: partial.preferences
          ? {
              ...this.inMemoryFallback.preferences,
              ...partial.preferences,
              customAbbreviations: partial.preferences.customAbbreviations
                ? { ...partial.preferences.customAbbreviations }
                : this.inMemoryFallback.preferences.customAbbreviations,
            }
          : this.inMemoryFallback.preferences,
        customSites: partial.customSites
          ? { ...partial.customSites }
          : this.inMemoryFallback.customSites,
        siteSettings: partial.siteSettings
          ? { ...partial.siteSettings }
          : this.inMemoryFallback.siteSettings,
        siteOverrides: partial.siteOverrides
          ? { ...partial.siteOverrides }
          : this.inMemoryFallback.siteOverrides,
        excludedSites: partial.excludedSites
          ? [...partial.excludedSites]
          : this.inMemoryFallback.excludedSites,
      };
      return this.getSettings();
    }

    const syncUpdates: Record<string, any> = {};
    if (partial.globalMode !== undefined) syncUpdates.globalMode = this.normalizeMode(partial.globalMode);
    if (partial.conflictAction !== undefined) syncUpdates.conflictAction = partial.conflictAction;
    if (partial.interceptAmbientDownloads !== undefined)
      syncUpdates.interceptAmbientDownloads = partial.interceptAmbientDownloads;
    if (partial.preferences !== undefined) syncUpdates.preferences = partial.preferences;
    if (partial.customSites !== undefined) syncUpdates.customSites = partial.customSites;
    if (partial.siteSettings !== undefined) syncUpdates.siteSettings = partial.siteSettings;
    if (partial.excludedSites !== undefined) syncUpdates.excludedSites = partial.excludedSites;
    if (partial.smartContextSites !== undefined) syncUpdates.smartContextSites = partial.smartContextSites;
    if (partial.includeExecutables !== undefined) syncUpdates.includeExecutables = partial.includeExecutables;
    if (partial.timeoutSeconds !== undefined) syncUpdates.timeoutSeconds = partial.timeoutSeconds;
    if (partial.fallbackAction !== undefined) syncUpdates.fallbackAction = partial.fallbackAction;
    if (partial.syncEnabled !== undefined) syncUpdates.syncEnabled = partial.syncEnabled;

    if (Object.keys(syncUpdates).length > 0) {
      await chrome.storage.sync.set(syncUpdates);
    }

    const localUpdates: Record<string, any> = {};
    if (partial.recentStandardizations !== undefined) {
      localUpdates.recentStandardizations = partial.recentStandardizations;
    }
    if (partial.activeConfirmation !== undefined) {
      localUpdates.activeConfirmation = partial.activeConfirmation;
    }
    if (partial.siteOverrides !== undefined) {
      localUpdates.siteOverrides = partial.siteOverrides;
    }
    if (partial.authSession !== undefined) {
      localUpdates.authSession = partial.authSession;
    }
    if (partial.lastSyncTimestamp !== undefined) {
      localUpdates.lastSyncTimestamp = partial.lastSyncTimestamp;
    }

    if (Object.keys(localUpdates).length > 0) {
      await chrome.storage.local.set(localUpdates);
    }

    return this.getSettings();
  }

  /**
   * Computes the effective download naming mode for a given domain.
   */
  public async getEffectiveModeForDomain(domain: string): Promise<"ask" | "auto" | "off"> {
    const settings = await this.getSettings();
    const globalMode = this.normalizeMode(settings.globalMode);
    if (globalMode === "off") {
      return "off";
    }

    const cleanDomain = domain.toLowerCase().trim().replace(/^www\./, "");
    if (settings.excludedSites?.includes(cleanDomain)) {
      return "off";
    }

    if (cleanDomain && settings.siteSettings[cleanDomain]?.mode) {
      return this.normalizeMode(settings.siteSettings[cleanDomain].mode);
    }

    if (cleanDomain && settings.siteOverrides[cleanDomain]?.mode) {
      return this.normalizeMode(settings.siteOverrides[cleanDomain].mode);
    }

    return globalMode;
  }

  /**
   * Per-Site Memory: Save user override for a registrable domain in chrome.storage.local.
   */
  public async saveUserSiteOverride(domain: string, override: UserSiteOverride): Promise<void> {
    const cleanDomain = domain.toLowerCase().trim().replace(/^www\./, "");
    if (!cleanDomain) return;

    const current = await this.getSettings();
    const updated = {
      ...current.siteOverrides,
      [cleanDomain]: {
        ...(current.siteOverrides[cleanDomain] || {}),
        ...override,
      },
    };

    await this.saveSettings({ siteOverrides: updated });
  }

  public async getUserSiteOverrides(): Promise<Record<string, UserSiteOverride>> {
    const current = await this.getSettings();
    return current.siteOverrides || {};
  }

  /**
   * Excluded Sites Management
   */
  public async addExcludedSite(domain: string): Promise<void> {
    const clean = domain.toLowerCase().trim().replace(/^www\./, "");
    if (!clean) return;
    const settings = await this.getSettings();
    if (!settings.excludedSites.includes(clean)) {
      await this.saveSettings({ excludedSites: [...settings.excludedSites, clean] });
    }
  }

  public async removeExcludedSite(domain: string): Promise<void> {
    const clean = domain.toLowerCase().trim().replace(/^www\./, "");
    const settings = await this.getSettings();
    await this.saveSettings({ excludedSites: settings.excludedSites.filter((s) => s !== clean) });
  }

  /**
   * Pending Download Management in chrome.storage.session
   */
  public async setPendingDownload(downloadId: string | number, record: PendingDownloadRecord | null): Promise<void> {
    const key = `pending_${downloadId}`;

    if (!this.hasChromeSessionStorage()) {
      if (record) {
        this.inMemorySession.set(key, record);
      } else {
        this.inMemorySession.delete(key);
      }
      // Also update activeConfirmation for popup backwards-compatibility
      await this.saveSettings({ activeConfirmation: record });
      return;
    }

    const session = (chrome.storage as any)?.session;
    try {
      if (record) {
        await session.set({ [key]: record });
      } else {
        await session.remove(key);
      }
    } catch {
      // fallback
    }

    // Keep activeConfirmation updated in local storage for popup inspection
    await this.saveSettings({ activeConfirmation: record });
  }

  public async getPendingDownload(downloadId: string | number): Promise<PendingDownloadRecord | null> {
    const key = `pending_${downloadId}`;

    if (!this.hasChromeSessionStorage()) {
      return this.inMemorySession.get(key) || null;
    }

    try {
      const session = (chrome.storage as any)?.session;
      const res = await session.get(key);
      return (res[key] as PendingDownloadRecord) || null;
    } catch {
      return null;
    }
  }

  public async getAllPendingDownloads(): Promise<PendingDownloadRecord[]> {
    if (!this.hasChromeSessionStorage()) {
      return Array.from(this.inMemorySession.values());
    }

    try {
      const session = (chrome.storage as any)?.session;
      const all = await session.get(null);
      const pending: PendingDownloadRecord[] = [];
      for (const [k, v] of Object.entries(all)) {
        if (k.startsWith("pending_") && v && typeof v === "object") {
          pending.push(v as PendingDownloadRecord);
        }
      }
      return pending;
    } catch {
      return [];
    }
  }

  /**
   * Sets per-site specific configuration.
   */
  public async setSiteConfig(domain: string, config: SiteSpecificConfig): Promise<void> {
    const cleanDomain = domain.toLowerCase().trim().replace(/^www\./, "");
    if (!cleanDomain) return;

    const current = await this.getSettings();
    const updatedSites = {
      ...current.siteSettings,
      [cleanDomain]: {
        ...(current.siteSettings[cleanDomain] || {}),
        ...config,
      },
    };

    await this.saveSettings({ siteSettings: updatedSites });
  }

  public async removeSiteConfig(domain: string): Promise<void> {
    const cleanDomain = domain.toLowerCase().trim().replace(/^www\./, "");
    const current = await this.getSettings();
    const updatedSites = { ...current.siteSettings };
    delete updatedSites[cleanDomain];
    await this.saveSettings({ siteSettings: updatedSites });
  }

  /**
   * Resets custom naming preferences to OpenPlate default standard.
   */
  public async resetPreferencesToDefault(): Promise<void> {
    const freshPrefs: CustomNamingPreferences = {
      ...DEFAULT_NAMING_PREFERENCES,
      customAbbreviations: {},
    };

    if (!this.hasChromeStorage()) {
      this.inMemoryFallback.preferences = freshPrefs;
      return;
    }

    await chrome.storage.sync.set({ preferences: freshPrefs });
  }

  /**
   * Records a completed standardization to local history.
   * Matches the exact shape the website uses.
   */
  public async recordStandardization(record: {
    rawName: string;
    standardizedName: string;
    domain: string;
    mode: string;
    isCanonical: boolean;
  }): Promise<StandardizationHistoryRecord> {
    const newRecord: StandardizationHistoryRecord = {
      ...record,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };

    const current = await this.getSettings();
    // Cap at 100 entries to prevent unbounded storage growth
    const updated = [newRecord, ...current.recentStandardizations].slice(0, 100);
    await this.saveSettings({ recentStandardizations: updated });
    return newRecord;
  }

  public async setConfirmationRequest(request: PendingDownloadRecord | null): Promise<void> {
    await this.saveSettings({ activeConfirmation: request });
  }

  public static readonly STALE_THRESHOLD_MS = 10 * 60 * 1000; // 10 minutes

  public async getActiveConfirmation(): Promise<PendingDownloadRecord | null> {
    const settings = await this.getSettings();
    const conf = settings.activeConfirmation;
    if (!conf) return null;

    if (conf.createdAt) {
      const ageMs = Date.now() - new Date(conf.createdAt).getTime();
      if (ageMs > ExtensionStorageService.STALE_THRESHOLD_MS) {
        await this.setConfirmationRequest(null);
        return null;
      }
    }

    return conf;
  }

  public async clearHistory(): Promise<void> {
    await this.saveSettings({ recentStandardizations: [] });
  }

  /**
   * Authentication session storage helpers
   */
  public async getAuthSession(): Promise<ExtensionAuthSession | null> {
    const settings = await this.getSettings();
    const session = settings.authSession;
    if (!session) return null;

    if (session.expiresAt) {
      const now = new Date();
      const expiry = new Date(session.expiresAt);
      if (expiry <= now) {
        await this.clearAuthSession();
        return null;
      }
    }

    return session;
  }

  public async setAuthSession(session: ExtensionAuthSession | null): Promise<void> {
    await this.saveSettings({ authSession: session });
  }

  public async clearAuthSession(): Promise<void> {
    await this.saveSettings({ authSession: null });
  }

  public async getHistory(): Promise<StandardizationHistoryRecord[]> {
    const settings = await this.getSettings();
    return settings.recentStandardizations || [];
  }

  public async searchHistory(query: string): Promise<StandardizationHistoryRecord[]> {
    const history = await this.getHistory();
    const cleanQuery = query.toLowerCase().trim();
    if (!cleanQuery) return history;

    return history.filter(
      (rec) =>
        (rec.rawName && rec.rawName.toLowerCase().includes(cleanQuery)) ||
        (rec.standardizedName && rec.standardizedName.toLowerCase().includes(cleanQuery)) ||
        (rec.domain && rec.domain.toLowerCase().includes(cleanQuery))
    );
  }

  public async exportHistoryJson(): Promise<string> {
    const history = await this.getHistory();
    return JSON.stringify(history, null, 2);
  }

  public async exportHistoryCsv(): Promise<string> {
    const history = await this.getHistory();
    const headers = ["id", "timestamp", "domain", "mode", "isCanonical", "rawName", "standardizedName"];
    const rows = history.map((rec) => [
      rec.id,
      rec.timestamp,
      rec.domain,
      rec.mode,
      rec.isCanonical ? "true" : "false",
      `"${(rec.rawName || "").replace(/"/g, '""')}"`,
      `"${(rec.standardizedName || "").replace(/"/g, '""')}"`,
    ].join(","));

    return [headers.join(","), ...rows].join("\n");
  }
}

export const extensionStorage = new ExtensionStorageService();
