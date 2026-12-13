import { SessionPlateRecord } from "../types/plate";

const STORAGE_KEY = "openplate_recent_records_v1";
const MAX_HISTORY_ITEMS = 100;

/**
 * Safely load persisted plate history from localStorage.
 * Handles missing, malformed, or outdated data structures gracefully.
 * Never loads or persists file content or full URLs.
 */
export function loadLocalHistory(): SessionPlateRecord[] {
  try {
    if (typeof window === "undefined" || !window.localStorage) {
      return [];
    }

    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return [];
    }

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }

    // Sanitize and validate each entry
    const validRecords: SessionPlateRecord[] = [];
    for (const item of parsed) {
      if (
        item &&
        typeof item === "object" &&
        typeof item.id === "string" &&
        typeof item.rawName === "string" &&
        typeof item.generatedName === "string"
      ) {
        validRecords.push({
          id: item.id,
          rawName: item.rawName,
          generatedName: item.generatedName,
          createdAt: typeof item.createdAt === "string" ? item.createdAt : new Date().toISOString(),
          trace: item.trace && typeof item.trace === "object" ? item.trace : undefined,
        });
      }
    }

    return validRecords.slice(0, MAX_HISTORY_ITEMS);
  } catch {
    // If JSON parsing or localStorage access throws, return safe empty list
    return [];
  }
}

/**
 * Persist records to localStorage.
 * Only saves metadata needed for history (id, rawName, generatedName, createdAt, trace).
 * Never saves file contents, buffers, or URLs.
 */
export function saveLocalHistory(records: SessionPlateRecord[]): void {
  try {
    if (typeof window === "undefined" || !window.localStorage) {
      return;
    }

    const sanitized = records.slice(0, MAX_HISTORY_ITEMS).map((r) => ({
      id: r.id,
      rawName: r.rawName,
      generatedName: r.generatedName,
      createdAt: r.createdAt,
      trace: r.trace,
    }));

    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitized));
  } catch {
    // Gracefully handle storage quota or privacy restrictions
  }
}

/**
 * Clear only the local history records without affecting any backend database or other storage keys.
 */
export function clearLocalHistory(): void {
  try {
    if (typeof window === "undefined" || !window.localStorage) {
      return;
    }
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}
