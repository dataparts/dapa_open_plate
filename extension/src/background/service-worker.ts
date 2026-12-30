/**
 * OpenPlate Background Service Worker (Manifest V3)
 *
 * ARCHITECTURAL CONSTRAINTS & BROWSER LIMITATIONS:
 * 1. An extension cannot rename files that have already finished downloading. Renaming is only
 *    possible during the chrome.downloads.onDeterminingFilename event before the file is written to disk.
 * 2. If another extension also intercepts downloads and renames files via onDeterminingFilename,
 *    the LAST extension installed/enabled in Chrome wins.
 *
 * Responsibilities:
 * - Register exactly one chrome.downloads.onDeterminingFilename listener synchronously at the top level.
 * - Call suggest exactly once on every execution path.
 * - Event-driven: Ask me each time (default), Auto-rename when confident, Off.
 * - Silent skips: byExtensionId, incognito, Spec 3.0 already valid, excluded sites, executables.
 * - Transient storage: chrome.storage.session with keepalive during prompt timeout.
 * - Queue management: Detect 2+ downloads within 2s from the same site and offer batch confirmation.
 * - Pause/resume: Popup connects a named port; timer pauses on hover/focus, resumes on leave/blur.
 * - Hard cap: 90s total per download (PROMPT_HARD_CAP_MS).
 */

import { extensionStorage } from "../storage/extensionStorage";
import { detectContext, extractRegistrableDomain } from "../context/detectContext";
import { validateOpenPlateName } from "../../../src/engine/validator";
import { sanitizeWord } from "../../../src/engine/rules";
import { PendingDownloadRecord } from "../storage/types";
import { getWebBaseUrl, getApiBaseUrl } from "../config/appConfig";

/** Maximum total time (ms) the popup can pause/resume the timeout. */
const PROMPT_HARD_CAP_MS = 90_000;
/** Default timeout when settings are unavailable. */
const DEFAULT_TIMEOUT_MS = 20_000;

interface PendingActiveItem {
  id: number;
  item: chrome.downloads.DownloadItem;
  suggest: (suggestion: chrome.downloads.DownloadFilenameSuggestion) => void;
  timer: ReturnType<typeof setTimeout> | null;
  suggestedName: string;
  site: string;
  startTime: number;
  lastResumedAt: number | null;
  remainingMs: number;
  fallbackAction: "cancel" | "rename";
  port: chrome.runtime.Port | null;
}

// In-memory active suggestion callbacks keyed by download ID
const activePendingMap = new Map<number, PendingActiveItem>();

// Recent downloads tracked per-domain to detect 2+ downloads within 2s
const recentDomainBatches = new Map<string, { lastTime: number; downloadIds: number[] }>();

// Keepalive interval reference
let keepAliveTimer: ReturnType<typeof setInterval> | null = null;

function ensureKeepAlive() {
  if (keepAliveTimer) return;
  keepAliveTimer = setInterval(async () => {
    if (activePendingMap.size === 0) {
      stopKeepAliveIfIdle();
      return;
    }
    try {
      const session = (chrome.storage as any)?.session;
      if (session) await session.get("keepalive");
    } catch {
      // ignore
    }
  }, 15000);
}

function stopKeepAliveIfIdle(): void {
  if (activePendingMap.size > 0 || keepAliveTimer === null) return;
  clearInterval(keepAliveTimer);
  keepAliveTimer = null;
}

/**
 * Write a skip/error event to session storage so the popup can display it.
 * Never stores URL, referrer, or page title.
 */
export async function writeLastEvent(
  kind: "skipped" | "error",
  reason: string,
  originalName: string
): Promise<void> {
  try {
    const session = (chrome.storage as any)?.session;
    if (session) {
      await session.set({ lastEvent: { kind, reason, originalName, at: Date.now() } });
    }
  } catch {
    // ignore
  }
}

/**
 * Check whether a file is an executable, installer, or script package.
 */
function isExecutableType(filename?: string, mime?: string): boolean {
  if (!filename) return false;
  const executableExtRegex =
    /\.(exe|msi|dmg|pkg|deb|rpm|appimage|bat|cmd|ps1|sh|apk|bin|iso|img|vbs|gadget|wsf|cpl|jar|scr)$/i;
  if (executableExtRegex.test(filename.trim())) return true;
  if (mime) {
    const cleanMime = mime.toLowerCase().split(";")[0].trim();
    const executableMimes = new Set([
      "application/x-msdownload",
      "application/x-ms-installer",
      "application/x-apple-diskimage",
      "application/x-executable",
      "application/x-debian-package",
      "application/x-redhat-package-manager",
    ]);
    if (executableMimes.has(cleanMime)) return true;
  }
  return false;
}

/**
 * Sanitize filename suggestion strictly to a base filename without path separators or "..".
 */
export function sanitizeSuggestionFilename(name: string, fallbackOriginal: string): string {
  if (!name || typeof name !== "string") return fallbackOriginal;
  let base = name.replace(/^.*[\\\/]/, "").replace(/\.\./g, "").trim();
  base = base.replace(/[\x00-\x1f\x7f<>:"\/\\|?*]/g, "").trim();
  return base || fallbackOriginal;
}

/**
 * Update the extension toolbar action badge with current queue count.
 */
async function updateActionBadge(count: number) {
  if (typeof chrome === "undefined" || !chrome.action?.setBadgeText) return;
  try {
    if (count > 0) {
      await chrome.action.setBadgeText({ text: String(count) });
      if (chrome.action.setBadgeBackgroundColor) {
        await chrome.action.setBadgeBackgroundColor({ color: "#0D9488" });
      }
    } else {
      await chrome.action.setBadgeText({ text: "" });
    }
  } catch {
    // ignore
  }
}

/**
 * Surface pending confirmation to user via openPopup (Chrome 127+) or fallback to badge.
 */
async function surfacePromptToUser(queueCount: number) {
  await updateActionBadge(queueCount);
  if (typeof chrome !== "undefined" && chrome.action && typeof (chrome.action as any).openPopup === "function") {
    try {
      await (chrome.action as any).openPopup();
    } catch {
      // openPopup may fail if another popup is active, window is unfocused, or user gesture required.
    }
  }
}

/**
 * Schedule (or reschedule) the timeout for a pending item.
 * Respects the hard cap of PROMPT_HARD_CAP_MS from startTime.
 */
function scheduleTimer(pending: PendingActiveItem): void {
  if (pending.timer) clearTimeout(pending.timer);

  const now = Date.now();
  const hardCapRemaining = pending.startTime + PROMPT_HARD_CAP_MS - now;
  const allowedMs = Math.max(0, Math.min(pending.remainingMs, hardCapRemaining));

  if (allowedMs <= 0) {
    // Fire immediately
    pending.timer = null;
    pending.lastResumedAt = null;
    handleTimeout(pending);
    return;
  }

  pending.lastResumedAt = now;
  pending.timer = setTimeout(() => handleTimeout(pending), allowedMs);
}

function removeBatchReference(site: string, downloadId: number): void {
  const batch = recentDomainBatches.get(site);
  if (!batch) return;
  batch.downloadIds = batch.downloadIds.filter((id) => id !== downloadId);
  if (batch.downloadIds.length === 0) {
    recentDomainBatches.delete(site);
  }
}

async function cancelPendingDownload(pending: PendingActiveItem, reason: "timeout-cancelled" | "cancelled"): Promise<void> {
  if (pending.timer) clearTimeout(pending.timer);
  activePendingMap.delete(pending.id);
  stopKeepAliveIfIdle();
  removeBatchReference(pending.site, pending.id);
  await extensionStorage.setPendingDownload(pending.id, null);
  await updateActionBadge(activePendingMap.size);
  await writeLastEvent("skipped", reason, pending.item.filename);

  if (typeof chrome !== "undefined" && chrome.downloads?.cancel) {
    try {
      await chrome.downloads.cancel(pending.id);
      return;
    } catch {
      // If cancel throws, fall through safely
    }
  }
}

async function handleTimeout(pending: PendingActiveItem): Promise<void> {
  if (pending.fallbackAction === "rename") {
    activePendingMap.delete(pending.id);
    stopKeepAliveIfIdle();
    removeBatchReference(pending.site, pending.id);
    await extensionStorage.setPendingDownload(pending.id, null);
    await updateActionBadge(activePendingMap.size);
    const chosenName = sanitizeSuggestionFilename(pending.suggestedName, pending.item.filename);
    pending.suggest({ filename: chosenName, conflictAction: "uniquify" });
    return;
  }

  // Never silently download the original filename on timeout — cancel instead
  await cancelPendingDownload(pending, "timeout-cancelled");
}

// =============================================================================
// Port-based Pause/Resume from Popup
// Connect name: "openplate-prompt-<downloadId>"
// =============================================================================
if (typeof chrome !== "undefined" && chrome.runtime?.onConnect) {
  chrome.runtime.onConnect.addListener((port: chrome.runtime.Port) => {
    const match = port.name.match(/^openplate-prompt-(\d+)$/);
    if (!match) return;

    const downloadId = Number(match[1]);

    port.onMessage.addListener((msg: any) => {
      const pending = activePendingMap.get(downloadId);
      if (!pending) return;

      const now = Date.now();
      const hardCapRemaining = Math.max(0, pending.startTime + PROMPT_HARD_CAP_MS - now);

      if (msg?.type === "pause") {
        // Pause: subtract elapsed since last resume, clear timer, keep keepalive running
        if (pending.timer !== null && pending.lastResumedAt !== null) {
          const elapsed = Math.max(0, now - pending.lastResumedAt);
          pending.remainingMs = Math.max(0, pending.remainingMs - elapsed);
          clearTimeout(pending.timer);
          pending.timer = null;
          pending.lastResumedAt = null;
        }
        pending.remainingMs = Math.min(pending.remainingMs, hardCapRemaining);
      } else if (msg?.type === "resume") {
        // Resume: restart timer with remaining time (at least 5s, capped by hard cap)
        if (pending.timer === null) {
          pending.remainingMs = Math.min(Math.max(5000, pending.remainingMs), hardCapRemaining);
          scheduleTimer(pending);
        }
      } else if (msg?.type === "get-remaining") {
        const elapsed =
          pending.timer !== null && pending.lastResumedAt !== null
            ? Math.max(0, now - pending.lastResumedAt)
            : 0;
        const reply = Math.max(0, Math.min(pending.remainingMs - elapsed, hardCapRemaining));
        try { port.postMessage({ type: "remaining", remainingMs: reply }); } catch { /* ignore */ }
      }
    });

    port.onDisconnect.addListener(() => {
      const pending = activePendingMap.get(downloadId);
      if (!pending) return;
      // Popup closed without user action — resume with at least 5s (bounded by hard cap)
      if (pending.timer === null) {
        const hardCapRemaining = Math.max(0, pending.startTime + PROMPT_HARD_CAP_MS - Date.now());
        pending.remainingMs = Math.min(Math.max(5000, pending.remainingMs), hardCapRemaining);
        scheduleTimer(pending);
      }
    });

    // Store port reference
    const pending = activePendingMap.get(downloadId);
    if (pending) pending.port = port;
  });
}

// =============================================================================
// Token Handoff: Website → Extension (externally connectable)
// =============================================================================
if (typeof chrome !== "undefined" && chrome.runtime?.onMessageExternal) {
  chrome.runtime.onMessageExternal.addListener(
    (message: any, sender: chrome.runtime.MessageSender, sendResponse: (r: any) => void) => {
      (async () => {
        try {
          // Validate origin
          const allowedOrigin = getWebBaseUrl();
          const senderOrigin =
            sender.origin ||
            (sender.url ? new URL(sender.url).origin : "");

          if (!senderOrigin || senderOrigin !== allowedOrigin) {
            sendResponse({ ok: false });
            return;
          }

          if (!message || typeof message !== "object") {
            sendResponse({ ok: false });
            return;
          }

          // Strict shape check: only allow known message types with expected fields
          if (message.type === "openplate-token-handoff") {
            const token = message.token;
            if (!token || typeof token !== "string" || !token.trim()) {
              sendResponse({ ok: false });
              return;
            }

            // Verify token with backend before storing/showing signed-in state
            const apiBase = getApiBaseUrl();
            const resp = await fetch(`${apiBase}/api/v1/auth/extension/session`, {
              method: "GET",
              headers: { Authorization: `Bearer ${token}` },
            });

            if (resp.status === 401 || !resp.ok) {
              await extensionStorage.clearAuthSession();
              sendResponse({ ok: false });
              return;
            }

            const sessionData = await resp.json();
            await extensionStorage.setAuthSession({
              token,
              expiresAt:
                sessionData?.expiresAt ||
                sessionData?.session?.expiresAt ||
                new Date(Date.now() + 7 * 86400 * 1000).toISOString(),
              user: sessionData?.user || sessionData?.session?.user,
            });

            // Trigger history sync
            try {
              const { historySync } = await import("../sync/historySync");
              await historySync.queueSyncWithBackoff();
            } catch {
              // non-fatal
            }

            sendResponse({ ok: true });
          } else if (message.type === "openplate-disconnect") {
            await extensionStorage.clearAuthSession();
            try {
              const { historySync } = await import("../sync/historySync");
              historySync.clearCloudCache();
            } catch {
              // non-fatal
            }
            sendResponse({ ok: true });
          } else {
            sendResponse({ ok: false });
          }
        } catch {
          sendResponse({ ok: false });
        }
      })();
      return true;
    }
  );
}

// =============================================================================
// Top-Level Event Listener: chrome.downloads.onDeterminingFilename
// Must be registered synchronously at top-level of service worker.
// =============================================================================
if (typeof chrome !== "undefined" && chrome.downloads?.onDeterminingFilename) {
  chrome.downloads.onDeterminingFilename.addListener((item, suggest) => {
    let hasSuggested = false;

    // Enforce calling suggest exactly once
    const safeSuggest = (suggestion: chrome.downloads.DownloadFilenameSuggestion) => {
      if (!hasSuggested) {
        hasSuggested = true;
        try {
          suggest(suggestion);
        } catch {
          // ignore
        }
      }
    };

    try {
      // -------------------------------------------------------------------------
      // Synchronous Fast-Path Silent Skips
      // -------------------------------------------------------------------------
      // 1. Download initiated by an extension (this one or another)
      if (item.byExtensionId) {
        safeSuggest({ filename: item.filename, conflictAction: "uniquify" });
        writeLastEvent("skipped", "other-extension", item.filename);
        return false;
      }

      // 2. Incognito download
      if ((item as any).incognito) {
        safeSuggest({ filename: item.filename, conflictAction: "uniquify" });
        writeLastEvent("skipped", "incognito", item.filename);
        return false;
      }

      // 3. Name already complies with OpenPlate Spec 3.0 standard
      try {
        const validation = validateOpenPlateName(item.filename);
        if (validation.isValid) {
          safeSuggest({ filename: item.filename, conflictAction: "uniquify" });
          // Record "already_standard" skip event (non-awaited for sync path)
          writeLastEvent("skipped", "already-standard", item.filename);
          return false;
        }
      } catch {
        // proceed if validator throws
      }

      // -------------------------------------------------------------------------
      // Asynchronous Context Detection & Decision Pipeline
      // -------------------------------------------------------------------------
      (async () => {
        try {
          const settings = await extensionStorage.getSettings();

          // Check if naming is turned Off globally
          if (settings.globalMode === "off" || !settings.interceptAmbientDownloads) {
            safeSuggest({ filename: item.filename, conflictAction: "uniquify" });
            await writeLastEvent("skipped", "mode-off", item.filename);
            return;
          }

          // Executable / installer protection: skip unless user explicitly opted in
          if (!settings.includeExecutables && isExecutableType(item.filename, item.mime)) {
            safeSuggest({ filename: item.filename, conflictAction: "uniquify" });
            await writeLastEvent("skipped", "executable", item.filename);
            return;
          }

          // Identify site
          const downloadUrl = (item as any).finalUrl || item.url || "";
          const host = item.referrer || downloadUrl;
          const site = extractRegistrableDomain(host);

          // Excluded sites check
          if (settings.excludedSites && settings.excludedSites.includes(site)) {
            safeSuggest({ filename: item.filename, conflictAction: "uniquify" });
            await writeLastEvent("skipped", "site-excluded", item.filename);
            return;
          }

          // Per-site effective mode
          const effectiveMode = await extensionStorage.getEffectiveModeForDomain(site);
          if (effectiveMode === "off") {
            safeSuggest({ filename: item.filename, conflictAction: "uniquify" });
            await writeLastEvent("skipped", "mode-off", item.filename);
            return;
          }

          // Detect context synchronously and deterministically
          const siteOverrides = await extensionStorage.getUserSiteOverrides();
          const context = detectContext(item, undefined, siteOverrides);

          // ---------------------------------------------------------------------
          // Mode: AUTO — Renames automatically ONLY when confidence is High
          // ---------------------------------------------------------------------
          if (effectiveMode === "auto" && context.confidence === "High") {
            const finalName = sanitizeSuggestionFilename(context.standardizedName, item.filename);

            await extensionStorage.recordStandardization({
              rawName: item.filename,
              standardizedName: finalName,
              domain: site,
              mode: "auto",
              isCanonical: context.isCanonical,
            });

            safeSuggest({ filename: finalName, conflictAction: settings.conflictAction || "uniquify" });
            return;
          }

          // ---------------------------------------------------------------------
          // Mode: ASK (Default) or AUTO with Medium/Low confidence
          // ---------------------------------------------------------------------
          const now = Date.now();
          const existingBatch = recentDomainBatches.get(site);
          let batchCount = 1;

          if (existingBatch && now - existingBatch.lastTime <= 2000) {
            existingBatch.lastTime = now;
            existingBatch.downloadIds.push(item.id);
            batchCount = existingBatch.downloadIds.length;
          } else {
            recentDomainBatches.set(site, { lastTime: now, downloadIds: [item.id] });
          }

          // Prepare pending record
          const pendingRecord: PendingDownloadRecord = {
            id: String(item.id),
            downloadId: item.id,
            url: item.url || "",
            originalFilename: item.filename,
            suggestedFilename: context.standardizedName,
            currentEditedFilename: context.standardizedName,
            domain: site,
            category: context.category,
            title: context.title,
            creator: context.creator,
            confidence: context.confidence,
            reasons: context.reasons,
            status: "pending",
            createdAt: new Date().toISOString(),
            batchCount,
          };

          await extensionStorage.setPendingDownload(item.id, pendingRecord);

          // Setup timeout: user setting 10-60s, hard cap 90s
          const timeoutSeconds = Math.max(10, Math.min(60, settings.timeoutSeconds || 20));
          const timeoutMs = timeoutSeconds * 1000;

          const pendingActiveItem: PendingActiveItem = {
            id: item.id,
            item,
            suggest: safeSuggest,
            timer: null,
            suggestedName: context.standardizedName,
            site,
            startTime: now,
            lastResumedAt: null,
            remainingMs: timeoutMs,
            fallbackAction: settings.fallbackAction === "rename" ? "rename" : "cancel",
            port: null,
          };

          activePendingMap.set(item.id, pendingActiveItem);
          scheduleTimer(pendingActiveItem);

          // Ensure worker keepalive is active while waiting
          ensureKeepAlive();

          // Surface prompt via openPopup / toolbar badge
          await surfacePromptToUser(activePendingMap.size);
        } catch {
          // Failsafe error recovery: never block or break a download
          safeSuggest({ filename: item.filename, conflictAction: "uniquify" });
          await writeLastEvent("error", "error", item.filename);
        }
      })();

      // Keep channel open for async suggest
      return true;
    } catch {
      // Global failsafe: never block or break a download
      safeSuggest({ filename: item.filename, conflictAction: "uniquify" });
      writeLastEvent("error", "error", item.filename);
      return false;
    }
  });
}

// Clean up any stale pending download records if worker restarts mid-prompt
if (typeof chrome !== "undefined" && chrome.runtime?.onStartup) {
  chrome.runtime.onStartup.addListener(async () => {
    try {
      const pending = await extensionStorage.getAllPendingDownloads();
      for (const rec of pending) {
        await extensionStorage.setPendingDownload(rec.downloadId, null);
      }
      await updateActionBadge(0);
    } catch {
      // ignore
    }
  });
}

// =============================================================================
// First-Install Welcome Page
// =============================================================================
if (typeof chrome !== "undefined" && chrome.runtime?.onInstalled) {
  chrome.runtime.onInstalled.addListener((details) => {
    if (details.reason === "install" && chrome.tabs?.create) {
      const url = chrome.runtime.getURL ? chrome.runtime.getURL("welcome/welcome.html") : "welcome/welcome.html";
      chrome.tabs.create({ url });
    }
  });
}

// =============================================================================
// Runtime Message Listener: Coordinates decisions from Popup and Options UI
// =============================================================================
if (typeof chrome !== "undefined" && chrome.runtime?.onMessage) {
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message || typeof message !== "object") return;

    (async () => {
      try {
        switch (message.type) {
          case "GET_SETTINGS": {
            const settings = await extensionStorage.getSettings();
            sendResponse({ success: true, settings });
            break;
          }

          case "SAVE_SETTINGS": {
            const updated = await extensionStorage.saveSettings(message.payload || {});
            sendResponse({ success: true, settings: updated });
            break;
          }

          case "GET_PENDING_DOWNLOADS": {
            const pendingList = await extensionStorage.getAllPendingDownloads();
            sendResponse({ success: true, pending: pendingList });
            break;
          }

          case "CONFIRM_DOWNLOAD": {
            const { downloadId, filename, overrideSite, category, creator, title } = message.payload || {};
            const numId = Number(downloadId);
            const pending = activePendingMap.get(numId);

            if (pending) {
              if (pending.timer) clearTimeout(pending.timer);
              activePendingMap.delete(numId);
              stopKeepAliveIfIdle();
              await extensionStorage.setPendingDownload(numId, null);
              await updateActionBadge(activePendingMap.size);

              const safeName = sanitizeSuggestionFilename(filename || pending.suggestedName, pending.item.filename);

              await extensionStorage.recordStandardization({
                rawName: pending.item.filename,
                standardizedName: safeName,
                domain: pending.site,
                mode: "ask",
                isCanonical: safeName === pending.suggestedName,
              });

              if (overrideSite && pending.site) {
                await extensionStorage.saveUserSiteOverride(pending.site, { category, creator, title });
              }

              pending.suggest({ filename: safeName, conflictAction: "uniquify" });
              sendResponse({ success: true });
            } else {
              sendResponse({ success: false, error: "Pending download not found or expired." });
            }
            break;
          }

          case "CANCEL_DOWNLOAD": {
            const { downloadId } = message.payload || {};
            const numId = Number(downloadId);
            const pending = activePendingMap.get(numId);

            if (pending) {
              if (pending.timer) clearTimeout(pending.timer);
              activePendingMap.delete(numId);
              stopKeepAliveIfIdle();
              removeBatchReference(pending.site, numId);
              await extensionStorage.setPendingDownload(numId, null);
              await updateActionBadge(activePendingMap.size);
              pending.suggest({ filename: pending.item.filename, conflictAction: "uniquify" });
              sendResponse({ success: true });
            } else {
              sendResponse({ success: false, error: "Pending download not found or expired." });
            }
            break;
          }

          case "ABORT_DOWNLOAD": {
            const { downloadId } = message.payload || {};
            const numId = Number(downloadId);
            const pending = activePendingMap.get(numId);

            if (pending) {
              await cancelPendingDownload(pending, "cancelled");
              sendResponse({ success: true });
            } else {
              await extensionStorage.setPendingDownload(numId, null);
              if (typeof chrome !== "undefined" && chrome.downloads?.cancel) {
                try {
                  await chrome.downloads.cancel(numId);
                } catch {
                  // ignore
                }
              }
              sendResponse({ success: true });
            }
            break;
          }

          case "GET_HISTORY": {
            const history = await extensionStorage.getHistory();
            sendResponse({ success: true, history });
            break;
          }

          case "CLEAR_HISTORY": {
            await extensionStorage.clearHistory();
            sendResponse({ success: true });
            break;
          }

          case "CONFIRM_BATCH_DOWNLOAD": {
            // User approved batch rename for all pending items from this site
            const { downloadId, filename } = message.payload || {};
            const numId = Number(downloadId);
            const lead = activePendingMap.get(numId);
            if (!lead) {
              sendResponse({ success: false, error: "Lead pending not found." });
              break;
            }

            const safeName = sanitizeSuggestionFilename(filename || lead.suggestedName, lead.item.filename);
            const batch = recentDomainBatches.get(lead.site);
            const batchIds = batch ? [...batch.downloadIds] : [numId];

            for (const bid of batchIds) {
              const p = activePendingMap.get(bid);
              if (p) {
                if (p.timer) clearTimeout(p.timer);
                activePendingMap.delete(bid);
                stopKeepAliveIfIdle();
                await extensionStorage.setPendingDownload(bid, null);
                p.suggest({ filename: safeName, conflictAction: "uniquify" });
              }
            }
            await updateActionBadge(activePendingMap.size);
            sendResponse({ success: true });
            break;
          }

          default:
            sendResponse({ success: false, error: `Unknown message type: ${message.type}` });
        }
      } catch (err: any) {
        sendResponse({ success: false, error: err?.message || "Internal worker error" });
      }
    })();

    return true; // Keep channel open
  });
}

/**
 * Test helper: manually trigger the timeout fallback for a pending item.
 */
export async function triggerTimeoutForDownload(downloadId: number): Promise<void> {
  const pending = activePendingMap.get(downloadId);
  if (pending) {
    if (pending.timer) clearTimeout(pending.timer);
    await handleTimeout(pending);
  }
}

/** Test helper: expose activePendingMap for assertions. */
export function getActivePendingMap() {
  return activePendingMap;
}
