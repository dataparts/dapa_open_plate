import { SessionPlateRecord, CloudHistoryRecord, UserProfile } from "../types/plate";
import { syncCloudHistory, getCloudHistory, ApiError } from "./api";

export type SyncStateKind =
  | "signed_out"
  | "not_synced"
  | "syncing"
  | "synced"
  | "pending"
  | "offline"
  | "error"
  | "expired";

export interface SyncStatusInfo {
  kind: SyncStateKind;
  label: string;
  description: string;
  lastSyncedAt?: string;
  pendingCount: number;
  localCount: number;
  cloudCount: number;
}

const LAST_SYNC_KEY = "openplate_last_synced_at";

export function getStoredLastSyncTime(): string | null {
  try {
    return window.localStorage.getItem(LAST_SYNC_KEY);
  } catch {
    return null;
  }
}

export function setStoredLastSyncTime(isoString: string): void {
  try {
    window.localStorage.setItem(LAST_SYNC_KEY, isoString);
  } catch {
    // ignore
  }
}

/**
 * Format timestamp to a human-friendly short time string (e.g. "10:45 AM" or "Nov 24, 10:45 AM")
 */
export function formatSyncTime(isoString?: string | null): string {
  if (!isoString) return "";
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return "";
    const isToday = new Date().toDateString() === d.toDateString();
    if (isToday) {
      return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    }
    return d.toLocaleDateString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  } catch {
    return "";
  }
}

/**
 * Identify records in local storage that have not yet been confirmed in the cloud.
 * Matches by exact record ID, or composite (rawName + standardizedName).
 */
export function getPendingLocalRecords(
  localRecords: SessionPlateRecord[],
  cloudRecords: CloudHistoryRecord[]
): SessionPlateRecord[] {
  if (!localRecords || localRecords.length === 0) return [];
  if (!cloudRecords || cloudRecords.length === 0) return localRecords;

  const cloudIdSet = new Set(cloudRecords.map((c) => c.id));
  const cloudCompositeSet = new Set(cloudRecords.map((c) => `${c.rawName.trim()}:::${c.standardizedName.trim()}`));

  return localRecords.filter((loc) => {
    if (cloudIdSet.has(loc.id)) return false;
    const key = `${loc.rawName.trim()}:::${loc.generatedName.trim()}`;
    if (cloudCompositeSet.has(key)) return false;
    return true;
  });
}

/**
 * Calculate truthful sync status based on real session, network, and record counts.
 */
export function deriveSyncStatus({
  user,
  localRecords,
  cloudRecords,
  isSyncing,
  lastSyncedAt,
  syncError,
}: {
  user: UserProfile | null;
  localRecords: SessionPlateRecord[];
  cloudRecords: CloudHistoryRecord[];
  isSyncing: boolean;
  lastSyncedAt?: string | null;
  syncError?: Error | null;
}): SyncStatusInfo {
  const localCount = localRecords.length;
  const cloudCount = cloudRecords.length;

  // 1. Signed Out
  if (!user) {
    return {
      kind: "signed_out",
      label: "Local only",
      description: "Sign in to backup and sync your standardized filenames across devices.",
      pendingCount: 0,
      localCount,
      cloudCount: 0,
    };
  }

  // 2. Offline / Network Failure
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return {
      kind: "offline",
      label: "Offline",
      description: "Working offline. Standardization works 100% locally.",
      lastSyncedAt: lastSyncedAt || undefined,
      pendingCount: getPendingLocalRecords(localRecords, cloudRecords).length,
      localCount,
      cloudCount,
    };
  }

  // 3. Error / Expired Session
  if (syncError) {
    if (syncError instanceof ApiError && syncError.statusCode === 401) {
      return {
        kind: "expired",
        label: "Session expired, sign in again",
        description: "Your session has expired. Sign in to resume history synchronization.",
        lastSyncedAt: lastSyncedAt || undefined,
        pendingCount: getPendingLocalRecords(localRecords, cloudRecords).length,
        localCount,
        cloudCount,
      };
    }
    return {
      kind: "error",
      label: "Sync failed, retry",
      description: syncError.message || "Could not reach server to synchronize history.",
      lastSyncedAt: lastSyncedAt || undefined,
      pendingCount: getPendingLocalRecords(localRecords, cloudRecords).length,
      localCount,
      cloudCount,
    };
  }

  // 4. Currently Syncing
  if (isSyncing) {
    return {
      kind: "syncing",
      label: "Syncing...",
      description: "Synchronizing local filename records with your account...",
      lastSyncedAt: lastSyncedAt || undefined,
      pendingCount: getPendingLocalRecords(localRecords, cloudRecords).length,
      localCount,
      cloudCount,
    };
  }

  // Calculate pending items
  const pendingRecords = getPendingLocalRecords(localRecords, cloudRecords);
  const pendingCount = pendingRecords.length;

  // 5. Synced (only when pending is 0 AND we have a successful sync)
  if (pendingCount === 0 && (lastSyncedAt || cloudCount > 0)) {
    const formatted = formatSyncTime(lastSyncedAt);
    return {
      kind: "synced",
      label: formatted ? `Synced ${formatted}` : "Synced",
      description: "All standardized filenames on this device are synchronized to the cloud.",
      lastSyncedAt: lastSyncedAt || undefined,
      pendingCount: 0,
      localCount,
      cloudCount,
    };
  }

  // 6. Pending Items Not Synced Yet
  if (pendingCount > 0 && (cloudCount > 0 || lastSyncedAt)) {
    return {
      kind: "pending",
      label: `${pendingCount} not synced yet`,
      description: `${pendingCount} record${pendingCount === 1 ? " is" : "s are"} stored on this device and waiting to sync.`,
      lastSyncedAt: lastSyncedAt || undefined,
      pendingCount,
      localCount,
      cloudCount,
    };
  }

  // 7. Signed In, Nothing Synced Yet
  return {
    kind: "not_synced",
    label: "Signed in, not synced yet",
    description: "Your account is connected. Press Sync to upload session history.",
    pendingCount,
    localCount,
    cloudCount,
  };
}

/**
 * Execute an idempotent synchronization:
 * - Only uploads records that are NOT already in the cloud.
 * - Passes record IDs to avoid duplicate creation on the server.
 */
export async function executeDeduplicatedSync(
  localRecords: SessionPlateRecord[],
  currentCloudRecords: CloudHistoryRecord[]
): Promise<{
  updatedCloudRecords: CloudHistoryRecord[];
  syncedAt: string;
  countUploaded: number;
}> {
  const pending = getPendingLocalRecords(localRecords, currentCloudRecords);

  let syncedAt = new Date().toISOString();
  let countUploaded = 0;

  if (pending.length > 0) {
    const clientPayload = pending.map((r) => ({
      id: r.id.startsWith("local-") ? undefined : r.id, // Only send valid server IDs or let server assign
      rawName: r.rawName,
      standardizedName: r.generatedName,
      createdAt: r.createdAt,
      isCanonical: true,
    }));

    const result = await syncCloudHistory(
      clientPayload,
      getStoredLastSyncTime() || undefined
    );

    syncedAt = result.syncedAt;
    countUploaded = result.countSynced;
    setStoredLastSyncTime(syncedAt);
  }

  // Fetch updated cloud records to reconcile state
  const freshRes = await getCloudHistory({ limit: 100 });
  return {
    updatedCloudRecords: freshRes.records,
    syncedAt,
    countUploaded,
  };
}
