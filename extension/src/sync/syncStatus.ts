/**
 * OpenPlate Extension Sync Status Derivation
 * Uses the exact same state kinds and wording as frontend/src/services/syncManager.ts.
 */

import { ExtensionAuthSession, StandardizationHistoryRecord } from "../storage/types";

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

export function formatSyncTime(isoString?: string | null): string {
  if (!isoString) return "";
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return "";
    const isToday = new Date().toDateString() === d.toDateString();
    if (isToday) {
      return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    }
    return d.toLocaleDateString([], {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

export interface CloudRecordRef {
  id: string;
  rawName: string;
  standardizedName: string;
}

/**
 * Identify local records not yet confirmed in cloud (matching by ID or rawName:::standardizedName).
 */
export function getPendingExtensionRecords(
  localRecords: StandardizationHistoryRecord[],
  cloudRecords: CloudRecordRef[]
): StandardizationHistoryRecord[] {
  if (!localRecords || localRecords.length === 0) return [];
  if (!cloudRecords || cloudRecords.length === 0) return localRecords;

  const cloudIdSet = new Set(cloudRecords.map((c) => c.id));
  const cloudCompositeSet = new Set(
    cloudRecords.map((c) => `${c.rawName.trim()}:::${c.standardizedName.trim()}`)
  );

  return localRecords.filter((loc) => {
    if (cloudIdSet.has(loc.id)) return false;
    const key = `${loc.rawName.trim()}:::${loc.standardizedName.trim()}`;
    if (cloudCompositeSet.has(key)) return false;
    return true;
  });
}

/**
 * Derive truthful sync status matching website wording.
 * Never shows "Active" just because a token exists.
 */
export function deriveExtensionSyncStatus({
  session,
  localRecords,
  cloudRecords,
  isSyncing,
  lastSyncedAt,
  syncErrorStatus,
  syncErrorMessage,
  isOnline = typeof navigator !== "undefined" ? navigator.onLine !== false : true,
}: {
  session: ExtensionAuthSession | null;
  localRecords: StandardizationHistoryRecord[];
  cloudRecords: CloudRecordRef[];
  isSyncing: boolean;
  lastSyncedAt?: string | null;
  syncErrorStatus?: number;
  syncErrorMessage?: string;
  isOnline?: boolean;
}): SyncStatusInfo {
  const localCount = localRecords.length;
  const cloudCount = cloudRecords.length;

  // 1. Signed Out
  if (!session || !session.token) {
    return {
      kind: "signed_out",
      label: "Local only",
      description: "Sign in on the OpenPlate website to sync your standardized filenames.",
      pendingCount: 0,
      localCount,
      cloudCount: 0,
    };
  }

  // 2. Offline
  if (!isOnline) {
    return {
      kind: "offline",
      label: "Offline",
      description: "Working offline. Standardization works 100% locally.",
      lastSyncedAt: lastSyncedAt || undefined,
      pendingCount: getPendingExtensionRecords(localRecords, cloudRecords).length,
      localCount,
      cloudCount,
    };
  }

  // 3. Error / Expired
  if (syncErrorStatus === 401) {
    return {
      kind: "expired",
      label: "Session expired, sign in again",
      description: "Your session has expired. Sign in to resume history synchronization.",
      lastSyncedAt: lastSyncedAt || undefined,
      pendingCount: getPendingExtensionRecords(localRecords, cloudRecords).length,
      localCount,
      cloudCount,
    };
  }

  if (syncErrorMessage || (syncErrorStatus && syncErrorStatus >= 400)) {
    return {
      kind: "error",
      label: "Sync failed, retry",
      description: syncErrorMessage || "Could not reach server to synchronize history.",
      lastSyncedAt: lastSyncedAt || undefined,
      pendingCount: getPendingExtensionRecords(localRecords, cloudRecords).length,
      localCount,
      cloudCount,
    };
  }

  // 4. Syncing
  if (isSyncing) {
    return {
      kind: "syncing",
      label: "Syncing...",
      description: "Synchronizing local filename records with your account...",
      lastSyncedAt: lastSyncedAt || undefined,
      pendingCount: getPendingExtensionRecords(localRecords, cloudRecords).length,
      localCount,
      cloudCount,
    };
  }

  const pendingCount = getPendingExtensionRecords(localRecords, cloudRecords).length;

  // 5. Synced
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

  // 6. N not synced yet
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

  // 7. Signed in, not synced yet
  return {
    kind: "not_synced",
    label: "Signed in, not synced yet",
    description: "Your account is connected. Press Sync to upload session history.",
    pendingCount,
    localCount,
    cloudCount,
  };
}
