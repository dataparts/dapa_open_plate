/**
 * OpenPlate History Synchronization Client (Part 3)
 *
 * Implements:
 * - Local-first history invariant: local history is always the primary source of truth.
 * - Opt-in sync: only runs if the user is authenticated and explicitly enabled sync.
 * - Deduplicated sync: skips records already confirmed in the cloud (by id or rawName:::standardizedName).
 * - Offline queue + exponential backoff retry (1s -> 2s -> 4s ... capped at 60s).
 * - Privacy: never transmits full URLs, referrers, page titles, or file byte contents.
 */

import { getApiBaseUrl } from "../config/appConfig";
import { extensionStorage } from "../storage/extensionStorage";
import { StandardizationHistoryRecord } from "../storage/types";
import {
  CloudRecordRef,
  SyncStatusInfo,
  deriveExtensionSyncStatus,
  getPendingExtensionRecords,
} from "./syncStatus";

export const DEFAULT_API_BASE = getApiBaseUrl();

export class HistorySyncService {
  private apiBaseUrl: string;
  private confirmedCloudRecords: CloudRecordRef[] = [];
  private isSyncing = false;
  private retryAttempt = 0;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private lastErrorStatus?: number;
  private lastErrorMessage?: string;

  constructor(apiBaseUrl = getApiBaseUrl()) {
    this.apiBaseUrl = apiBaseUrl;
  }

  public setApiBaseUrl(url: string): void {
    this.apiBaseUrl = url.replace(/\/+$/, "");
  }

  public clearCloudCache(): void {
    this.confirmedCloudRecords = [];
    this.retryAttempt = 0;
    this.lastErrorStatus = undefined;
    this.lastErrorMessage = undefined;
    if (this.retryTimer) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
  }

  public getConfirmedCloudRecords(): CloudRecordRef[] {
    return [...this.confirmedCloudRecords];
  }

  public async getSyncStatus(): Promise<SyncStatusInfo> {
    const settings = await extensionStorage.getSettings();
    const session = await extensionStorage.getAuthSession();
    const localRecords = await extensionStorage.getHistory();

    return deriveExtensionSyncStatus({
      session,
      localRecords,
      cloudRecords: this.confirmedCloudRecords,
      isSyncing: this.isSyncing,
      lastSyncedAt: settings.lastSyncTimestamp,
      syncErrorStatus: this.lastErrorStatus,
      syncErrorMessage: this.lastErrorMessage,
    });
  }

  /**
   * Queue a background sync with exponential backoff on offline/network errors.
   * Never blocks or delays a download.
   */
  public queueSyncWithBackoff(): void {
    if (this.retryTimer) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }

    const delayMs = Math.min(60000, 1000 * Math.pow(2, this.retryAttempt));
    this.retryTimer = setTimeout(async () => {
      this.retryTimer = null;
      const result = await this.sync();
      if (!result.success && result.retryable) {
        this.retryAttempt = Math.min(this.retryAttempt + 1, 6);
        this.queueSyncWithBackoff();
      } else {
        this.retryAttempt = 0;
      }
    }, delayMs);
  }

  /**
   * Synchronize local history with cloud history (idempotent, deduplicated).
   */
  public async sync(): Promise<{
    success: boolean;
    syncedCount: number;
    serverRecordsReceived: number;
    message: string;
    statusCode?: number;
    retryable?: boolean;
  }> {
    const settings = await extensionStorage.getSettings();

    if (!settings.syncEnabled) {
      return {
        success: false,
        syncedCount: 0,
        serverRecordsReceived: 0,
        message: "Cloud synchronization is disabled (opt-in). Local-only mode active.",
      };
    }

    const session = await extensionStorage.getAuthSession();
    if (!session || !session.token) {
      return {
        success: false,
        syncedCount: 0,
        serverRecordsReceived: 0,
        message: "Authentication required to sync history. Please sign in.",
      };
    }

    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      this.lastErrorMessage = "Offline";
      return {
        success: false,
        syncedCount: 0,
        serverRecordsReceived: 0,
        message: "Offline. Records queued locally.",
        retryable: true,
      };
    }

    this.isSyncing = true;
    this.lastErrorStatus = undefined;
    this.lastErrorMessage = undefined;

    const localHistory = await extensionStorage.getHistory();

    // Only upload records NOT already confirmed in cloud
    const pendingToUpload = getPendingExtensionRecords(localHistory, this.confirmedCloudRecords);

    // Prepare client payload (metadata only, no full URLs, no file contents)
    const clientRecords = pendingToUpload.map((rec) => ({
      id: rec.id,
      rawName: rec.rawName,
      standardizedName: rec.standardizedName,
      domain: rec.domain,
      mode: rec.mode,
      isCanonical: rec.isCanonical,
      createdAt: rec.timestamp,
    }));

    try {
      const response = await fetch(`${this.apiBaseUrl}/api/v1/history/sync`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.token}`,
        },
        body: JSON.stringify({
          clientRecords,
          lastSyncTimestamp: settings.lastSyncTimestamp,
        }),
      });

      if (!response.ok) {
        this.isSyncing = false;
        this.lastErrorStatus = response.status;
        this.lastErrorMessage =
          response.status === 401
            ? "Session expired, sign in again"
            : `Sync failed with server status ${response.status}.`;
        return {
          success: false,
          syncedCount: 0,
          serverRecordsReceived: 0,
          statusCode: response.status,
          retryable: response.status >= 500 || response.status === 429,
          message: this.lastErrorMessage,
        };
      }

      const data = (await response.json()) as any;
      const serverRecords = (data.serverRecords || []) as Array<{
        id: string;
        rawName: string;
        standardizedName: string;
        domain: string | null;
        mode: string | null;
        isCanonical: boolean;
        createdAt: string;
      }>;

      // Track confirmed cloud records to prevent duplicate uploads on repeat sync
      const confirmedMap = new Map<string, CloudRecordRef>();
      for (const existing of this.confirmedCloudRecords) {
        confirmedMap.set(existing.id, existing);
      }
      for (const uploaded of clientRecords) {
        confirmedMap.set(uploaded.id, {
          id: uploaded.id,
          rawName: uploaded.rawName,
          standardizedName: uploaded.standardizedName,
        });
      }
      for (const sRec of serverRecords) {
        confirmedMap.set(sRec.id, {
          id: sRec.id,
          rawName: sRec.rawName,
          standardizedName: sRec.standardizedName,
        });
      }
      this.confirmedCloudRecords = Array.from(confirmedMap.values());

      // Merge server records into local history with stable ID & composite deduplication
      const mergedMap = new Map<string, StandardizationHistoryRecord>();
      const compositeSeen = new Set<string>();

      for (const rec of localHistory) {
        mergedMap.set(rec.id, rec);
        compositeSeen.add(`${rec.rawName.trim()}:::${rec.standardizedName.trim()}`);
      }

      for (const sRec of serverRecords) {
        const compKey = `${sRec.rawName.trim()}:::${sRec.standardizedName.trim()}`;
        if (!mergedMap.has(sRec.id) && !compositeSeen.has(compKey)) {
          compositeSeen.add(compKey);
          mergedMap.set(sRec.id, {
            id: sRec.id,
            rawName: sRec.rawName,
            standardizedName: sRec.standardizedName,
            domain: sRec.domain || "general",
            mode: (sRec.mode as any) || "ask",
            isCanonical: sRec.isCanonical,
            timestamp: sRec.createdAt,
          });
        }
      }

      const mergedList = Array.from(mergedMap.values()).sort(
        (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      );

      await extensionStorage.saveSettings({
        recentStandardizations: mergedList.slice(0, 100),
        lastSyncTimestamp: data.syncedAt || new Date().toISOString(),
      });

      this.isSyncing = false;
      this.retryAttempt = 0;

      return {
        success: true,
        syncedCount: clientRecords.length,
        serverRecordsReceived: serverRecords.length,
        message: "History synchronized successfully.",
      };
    } catch {
      this.isSyncing = false;
      this.lastErrorMessage = "Network interruption encountered.";
      return {
        success: false,
        syncedCount: 0,
        serverRecordsReceived: 0,
        retryable: true,
        message: "Network interruption encountered. All local records preserved safely.",
      };
    }
  }
}

export const historySync = new HistorySyncService();
