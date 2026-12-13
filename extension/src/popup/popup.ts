/**
 * OpenPlate Popup Controller (Part 2)
 * Implements states A-F, 3-mode segmented control, color-coded Spec 3.0 preview,
 * Edit 2-column grid with shared engine live preview, overflow menu, and keyboard controls.
 */

import {
  CATEGORIES,
  PlateCategory,
  decodeFileName,
  generateFileName,
  validateOpenPlateName,
} from "../../../src/engine";
import { getHistoryPageUrl } from "../config/appConfig";
import { extensionStorage } from "../storage/extensionStorage";
import { historySync } from "../sync/historySync";
import {
  DownloadNamingMode,
  ExtensionSettings,
  PendingDownloadRecord,
  StandardizationHistoryRecord,
} from "../storage/types";

export type PopupState = "idle" | "prompt" | "done" | "skipped" | "error";

export type SkipReasonType =
  | "other-extension"
  | "incognito"
  | "already-standard"
  | "already_standard"
  | "executable"
  | "site-excluded"
  | "excluded_site"
  | "mode-off"
  | "mode_off"
  | "timeout-cancelled"
  | "cancelled";

export interface SkippedInfo {
  reason: SkipReasonType;
  domain?: string;
  filename?: string;
  originalName?: string;
}

const MODE_HELP_TEXT: Record<"ask" | "auto" | "off", string> = {
  ask: "Prompts you to review and approve each download's name.",
  auto: "Renames high-confidence downloads automatically; asks when unsure.",
  off: "Downloads keep their original server-provided filenames.",
};

function getFileTypeIconSvg(ext: string): string {
  const clean = ext.toLowerCase();
  if (["png", "jpg", "jpeg", "gif", "webp", "svg"].includes(clean)) {
    return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>`;
  }
  if (["mp3", "wav", "flac", "aac", "ogg", "m4a"].includes(clean)) {
    return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>`;
  }
  if (["mp4", "mov", "mkv", "avi", "webm"].includes(clean)) {
    return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2"/></svg>`;
  }
  if (["zip", "tar", "gz", "rar", "7z", "tar.gz"].includes(clean)) {
    return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 8v13H3V8"/><path d="M1 3h22v5H1z"/><path d="M10 12h4"/></svg>`;
  }
  return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderColorCodedFilename(container: HTMLElement, filename: string): void {
  const decoded = decodeFileName(filename);
  if (!decoded) {
    container.textContent = filename;
    return;
  }

  const parts: string[] = [
    `<span class="seg-category">${escapeHtml(decoded.category)}</span>`,
    `<span class="seg-sep">_</span>`,
    `<span class="seg-title">${escapeHtml(decoded.title)}</span>`,
  ];

  if (decoded.creatorOrEvent) {
    parts.push(`<span class="seg-sep">_</span>`);
    parts.push(`<span class="seg-creator">${escapeHtml(decoded.creatorOrEvent)}</span>`);
  }

  parts.push(`<span class="seg-sep">_</span>`);
  parts.push(`<span class="seg-lang">${escapeHtml(decoded.language)}</span>`);
  parts.push(`<span class="seg-sep">_</span>`);
  parts.push(`<span class="seg-date">${escapeHtml(decoded.date.raw)}</span>`);
  parts.push(`<span class="seg-sep">.</span>`);
  parts.push(`<span class="seg-ext">${escapeHtml(decoded.extension)}</span>`);

  container.innerHTML = parts.join("");
}

export interface PopupController {
  setState: (state: PopupState, payload?: any) => void;
  getCurrentState: () => PopupState;
  getSettings: () => ExtensionSettings | null;
  destroy: () => void;
}

export async function initPopup(): Promise<PopupController> {
  const popupContainer = document.getElementById("popupContainer") as HTMLElement;
  const liveAnnouncer = document.getElementById("liveAnnouncer") as HTMLElement;

  // Header & Mode
  const headerAccountChip = document.getElementById("headerAccountChip") as HTMLElement | null;
  const syncStatusPill = document.getElementById("syncStatusPill") as HTMLElement | null;
  const btnOptions = document.getElementById("btnOptions") as HTMLButtonElement;
  const modeSegmented = document.getElementById("modeSegmented") as HTMLElement;
  const modeTabs = Array.from(document.querySelectorAll<HTMLButtonElement>(".seg-btn"));
  const modeHelpText = document.getElementById("modeHelpText") as HTMLParagraphElement;

  // States
  const stateIdle = document.getElementById("stateIdle") as HTMLElement;
  const statePrompt = document.getElementById("statePrompt") as HTMLElement;
  const stateDone = document.getElementById("stateDone") as HTMLElement;
  const stateSkipped = document.getElementById("stateSkipped") as HTMLElement;
  const stateError = document.getElementById("stateError") as HTMLElement;

  // Idle elements
  const idleRecentList = document.getElementById("idleRecentList") as HTMLElement;
  const btnOpenHistory = document.getElementById("btnOpenHistory") as HTMLButtonElement;

  // Prompt elements
  const promptFileIcon = document.getElementById("promptFileIcon") as HTMLElement;
  const promptDomainChip = document.getElementById("promptDomainChip") as HTMLElement;
  const promptOriginalName = document.getElementById("promptOriginalName") as HTMLElement;
  const promptSuggestedSegments = document.getElementById("promptSuggestedSegments") as HTMLElement;
  const promptConfidenceBadge = document.getElementById("promptConfidenceBadge") as HTMLElement;

  // Smart context (State F)
  const smartContextBanner = document.getElementById("smartContextBanner") as HTMLElement;
  const btnAllowSmartContext = document.getElementById("btnAllowSmartContext") as HTMLButtonElement;

  // Disclosures & Edit Grid
  const btnToggleWhy = document.getElementById("btnToggleWhy") as HTMLButtonElement;
  const whyPanel = document.getElementById("whyPanel") as HTMLElement;
  const whyReasonsList = document.getElementById("whyReasonsList") as HTMLUListElement;
  const traceCategory = document.getElementById("traceCategory") as HTMLElement;
  const traceTitle = document.getElementById("traceTitle") as HTMLElement;
  const traceCreator = document.getElementById("traceCreator") as HTMLElement;
  const traceLanguage = document.getElementById("traceLanguage") as HTMLElement;
  const traceDate = document.getElementById("traceDate") as HTMLElement;
  const traceExt = document.getElementById("traceExt") as HTMLElement;

  const btnToggleEdit = document.getElementById("btnToggleEdit") as HTMLButtonElement;
  const editGridPanel = document.getElementById("editGridPanel") as HTMLElement;
  const editCategory = document.getElementById("editCategory") as HTMLSelectElement;
  const editTitle = document.getElementById("editTitle") as HTMLInputElement;
  const editCreator = document.getElementById("editCreator") as HTMLInputElement;
  const editLanguage = document.getElementById("editLanguage") as HTMLInputElement;
  const editDate = document.getElementById("editDate") as HTMLInputElement;
  const editExtension = document.getElementById("editExtension") as HTMLInputElement;
  const editTitleError = document.getElementById("editTitleError") as HTMLElement;
  const editLangError = document.getElementById("editLangError") as HTMLElement;
  const editDateError = document.getElementById("editDateError") as HTMLElement;
  const editLivePreview = document.getElementById("editLivePreview") as HTMLElement;

  // Timeout & Actions
  const promptTimeoutText = document.getElementById("promptTimeoutText") as HTMLParagraphElement;
  const btnRenameDownload = document.getElementById("btnRenameDownload") as HTMLButtonElement;
  const btnBatchRename = document.getElementById("btnBatchRename") as HTMLButtonElement | null;
  const btnKeepOriginal = document.getElementById("btnKeepOriginal") as HTMLButtonElement;
  const btnCancelPrompt = document.getElementById("btnCancelPrompt") as HTMLButtonElement | null;
  const btnOverflowMenu = document.getElementById("btnOverflowMenu") as HTMLButtonElement;
  const overflowMenu = document.getElementById("overflowMenu") as HTMLElement;
  const menuCopyName = document.getElementById("menuCopyName") as HTMLButtonElement;
  const menuAlwaysAsk = document.getElementById("menuAlwaysAsk") as HTMLButtonElement;
  const menuNeverRename = document.getElementById("menuNeverRename") as HTMLButtonElement;
  const menuCancelDownload = document.getElementById("menuCancelDownload") as HTMLButtonElement;
  const cancelConfirmBar = document.getElementById("cancelConfirmBar") as HTMLElement;
  const btnConfirmAbort = document.getElementById("btnConfirmAbort") as HTMLButtonElement;
  const btnBackAbort = document.getElementById("btnBackAbort") as HTMLButtonElement;

  // Done / Skipped / Error
  const doneSavedName = document.getElementById("doneSavedName") as HTMLElement;
  const btnDoneCopy = document.getElementById("btnDoneCopy") as HTMLButtonElement;
  const btnDoneDismiss = document.getElementById("btnDoneDismiss") as HTMLButtonElement;
  const skippedReasonText = document.getElementById("skippedReasonText") as HTMLParagraphElement;
  const btnSkippedAction = document.getElementById("btnSkippedAction") as HTMLButtonElement;
  const btnSkippedDismiss = document.getElementById("btnSkippedDismiss") as HTMLButtonElement;
  const btnErrorDismiss = document.getElementById("btnErrorDismiss") as HTMLButtonElement;

  // Footer
  const btnFooterHistory = document.getElementById("btnFooterHistory") as HTMLButtonElement;
  const btnFooterSettings = document.getElementById("btnFooterSettings") as HTMLButtonElement;

  let currentState: PopupState = "idle";
  let currentSettings: ExtensionSettings | null = null;
  let activePending: PendingDownloadRecord | null = null;
  let activeSuggestedName = "";
  let countdownInterval: ReturnType<typeof setInterval> | null = null;
  let remainingSeconds = 20;
  let isPaused = false;
  // Port to service-worker for real pause/resume timeout
  let promptPort: chrome.runtime.Port | null = null;
  let remainingPollInterval: ReturnType<typeof setInterval> | null = null;

  // Populate category select from shared engine
  editCategory.innerHTML = "";
  CATEGORIES.forEach((cat) => {
    const opt = document.createElement("option");
    opt.value = cat;
    opt.textContent = cat;
    editCategory.appendChild(opt);
  });

  function announce(msg: string) {
    if (liveAnnouncer) {
      liveAnnouncer.textContent = msg;
    }
  }

  function openOptionsTab(section?: string) {
    if (typeof chrome !== "undefined" && chrome.tabs?.create && chrome.runtime?.getURL) {
      const base = chrome.runtime.getURL("options/options.html");
      chrome.tabs.create({ url: section ? `${base}#${section}` : base });
      return;
    }
    if (typeof chrome !== "undefined" && chrome.runtime?.openOptionsPage) {
      chrome.runtime.openOptionsPage();
    }
  }

  async function copyToClipboard(text: string, buttonEl?: HTMLButtonElement) {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      }
      if (buttonEl) {
        const prev = buttonEl.textContent;
        buttonEl.textContent = "Copied";
        setTimeout(() => {
          buttonEl.textContent = prev;
        }, 1500);
      }
      announce("Filename copied to clipboard.");
    } catch {
      // ignore clipboard errors in headless environments
    }
  }

  function updateModeUI(mode: DownloadNamingMode) {
    const normalized = extensionStorage.normalizeMode(mode);
    modeTabs.forEach((tab) => {
      const isSelected = tab.dataset.mode === normalized;
      tab.classList.toggle("active", isSelected);
      tab.setAttribute("aria-selected", String(isSelected));
      tab.tabIndex = isSelected ? 0 : -1;
    });
    modeHelpText.textContent = MODE_HELP_TEXT[normalized];
  }

  async function selectMode(mode: "ask" | "auto" | "off") {
    updateModeUI(mode);
    currentSettings = await extensionStorage.saveSettings({ globalMode: mode });
    announce(`Naming mode set to ${mode}.`);
  }

  function stopCountdown() {
    if (countdownInterval) {
      clearInterval(countdownInterval);
      countdownInterval = null;
    }
    if (remainingPollInterval) {
      clearInterval(remainingPollInterval);
      remainingPollInterval = null;
    }
  }

  function disconnectPort() {
    if (promptPort) {
      try { promptPort.disconnect(); } catch { /* ignore */ }
      promptPort = null;
    }
  }

  function updateTimeoutLabel() {
    if (!promptTimeoutText) return;
    promptTimeoutText.textContent = isPaused
      ? `Timer paused (${remainingSeconds}s remaining)`
      : `Cancels download in ${remainingSeconds}s unless approved`;
  }

  function sendPortMessage(type: string) {
    if (promptPort) {
      try { promptPort.postMessage({ type }); } catch { /* ignore */ }
    }
  }

  function startPromptPort(downloadId: number, initialSec: number) {
    disconnectPort();
    remainingSeconds = Math.max(1, initialSec);
    updateTimeoutLabel();

    if (typeof chrome !== "undefined" && chrome.runtime?.connect) {
      try {
        promptPort = chrome.runtime.connect({ name: `openplate-prompt-${downloadId}` });

        promptPort.onMessage.addListener((msg: any) => {
          if (msg?.type === "remaining" && typeof msg.remainingMs === "number") {
            remainingSeconds = Math.max(0, Math.round(msg.remainingMs / 1000));
            updateTimeoutLabel();
          }
        });

        promptPort.onDisconnect.addListener(() => {
          promptPort = null;
          stopCountdown();
        });

        // Poll remaining every 500ms
        remainingPollInterval = setInterval(() => {
          sendPortMessage("get-remaining");
        }, 500);
      } catch {
        // Port not available (test env or worker inactive) — fall back to cosmetic countdown
        startFallbackCountdown(initialSec);
      }
    } else {
      startFallbackCountdown(initialSec);
    }
  }

  function startFallbackCountdown(timeoutSec: number) {
    stopCountdown();
    remainingSeconds = Math.max(1, timeoutSec);
    updateTimeoutLabel();
    countdownInterval = setInterval(() => {
      if (isPaused) return;
      if (remainingSeconds > 0) {
        remainingSeconds -= 1;
        updateTimeoutLabel();
      } else {
        stopCountdown();
      }
    }, 1000);
  }

  function startCountdown(pending: PendingDownloadRecord, timeoutSec: number) {
    stopCountdown();
    const createdMs = pending.createdAt ? new Date(pending.createdAt).getTime() : Date.now();
    const elapsedSec = Math.max(0, Math.floor((Date.now() - createdMs) / 1000));
    const initialSec = Math.max(1, timeoutSec - elapsedSec);
    startPromptPort(pending.downloadId, initialSec);
  }

  function renderIdleRecent(records: StandardizationHistoryRecord[]) {
    const lastThree = records.slice(0, 3);
    if (lastThree.length === 0) {
      idleRecentList.innerHTML = `<p class="empty-recent">No renamed downloads yet.</p>`;
      return;
    }

    idleRecentList.innerHTML = "";
    lastThree.forEach((rec) => {
      const item = document.createElement("div");
      item.className = "recent-item";

      const textWrap = document.createElement("div");
      textWrap.className = "recent-item-text";

      const stdEl = document.createElement("div");
      stdEl.className = "recent-std";
      stdEl.textContent = rec.standardizedName;

      const metaEl = document.createElement("div");
      metaEl.className = "recent-meta";
      metaEl.textContent = `${rec.domain || "local"} · ${rec.rawName}`;

      textWrap.appendChild(stdEl);
      textWrap.appendChild(metaEl);

      const copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.className = "btn-secondary btn-sm";
      copyBtn.textContent = "Copy";
      copyBtn.setAttribute("aria-label", `Copy ${rec.standardizedName}`);
      copyBtn.addEventListener("click", () => copyToClipboard(rec.standardizedName, copyBtn));

      item.appendChild(textWrap);
      item.appendChild(copyBtn);
      idleRecentList.appendChild(item);
    });
  }

  function validateEditGrid(): { valid: boolean; previewName: string } {
    const rawTitle = editTitle.value.trim();
    const rawLang = editLanguage.value.trim().toUpperCase();
    const rawDate = editDate.value.trim();
    const rawCreator = editCreator.value.trim();
    const rawCategory = editCategory.value as PlateCategory;
    const rawExt = editExtension.value.trim() || "pdf";

    let valid = true;

    if (!rawTitle) {
      editTitleError.textContent = "Title is required (use clear full words).";
      editTitleError.hidden = false;
      valid = false;
    } else {
      editTitleError.hidden = true;
    }

    if (!/^[A-Z]{3}$/.test(rawLang)) {
      editLangError.textContent = "Use a 3-letter uppercase language code (e.g. ENG, TAM).";
      editLangError.hidden = false;
      valid = false;
    } else {
      editLangError.hidden = true;
    }

    if (rawDate && !/^\d{4}_\d{2}_\d{2}$/.test(rawDate)) {
      editDateError.textContent = "Date must match YYYY_MM_DD.";
      editDateError.hidden = false;
      valid = false;
    } else {
      editDateError.hidden = true;
    }

    const result = generateFileName({
      category: rawCategory,
      title: rawTitle || "file",
      creatorOrEvent: rawCreator || undefined,
      language: /^[A-Z]{3}$/.test(rawLang) ? rawLang : "ENG",
      date: /^\d{4}_\d{2}_\d{2}$/.test(rawDate) ? rawDate : undefined,
      extension: rawExt,
    });

    const validationCheck = validateOpenPlateName(result.generatedName);
    if (!validationCheck.isValid && valid && validationCheck.errors.length > 0) {
      editDateError.textContent = validationCheck.errors[0];
      editDateError.hidden = false;
      valid = false;
    }

    activeSuggestedName = result.generatedName;
    editLivePreview.textContent = result.generatedName;
    renderColorCodedFilename(promptSuggestedSegments, result.generatedName);
    return { valid, previewName: result.generatedName };
  }

  async function checkSmartContextPermission(domain: string) {
    smartContextBanner.hidden = true;
    if (!domain || domain === "local") return;
    const enabledSites = currentSettings?.smartContextSites || [];
    if (!enabledSites.includes(domain)) return;

    if (typeof chrome !== "undefined" && chrome.permissions?.contains) {
      try {
        const hasPerm = await chrome.permissions.contains({
          origins: [`https://${domain}/*`, `http://${domain}/*`],
        });
        if (!hasPerm) {
          smartContextBanner.hidden = false;
        }
      } catch {
        // ignore
      }
    } else {
      smartContextBanner.hidden = false;
    }
  }

  function populatePrompt(pending: PendingDownloadRecord) {
    activePending = pending;
    activeSuggestedName = pending.currentEditedFilename || pending.suggestedFilename;

    const decoded = decodeFileName(activeSuggestedName);
    const ext = decoded?.extension || "pdf";

    promptFileIcon.innerHTML = getFileTypeIconSvg(ext);
    promptDomainChip.textContent = pending.domain || "local";
    promptOriginalName.textContent = pending.originalFilename;
    renderColorCodedFilename(promptSuggestedSegments, activeSuggestedName);

    // Confidence badge
    const confLower = (pending.confidence || "Medium").toLowerCase();
    promptConfidenceBadge.textContent = pending.confidence || "Medium";
    promptConfidenceBadge.className = `confidence-badge ${confLower}`;

    // Why this name disclosure + trace
    whyReasonsList.innerHTML = "";
    const reasons = pending.reasons?.length ? pending.reasons : ["Standardized using OpenPlate Spec 3.0."];
    reasons.forEach((reason) => {
      const li = document.createElement("li");
      li.textContent = reason;
      whyReasonsList.appendChild(li);
    });

    traceCategory.textContent = decoded?.category || pending.category || "--";
    traceTitle.textContent = decoded?.title || pending.title || "--";
    traceCreator.textContent = decoded?.creatorOrEvent || pending.creator || "--";
    traceLanguage.textContent = decoded?.language || "ENG";
    traceDate.textContent = decoded?.date?.raw || "--";
    traceExt.textContent = decoded?.extension || ext;

    // Populate Edit grid fields
    editCategory.value = decoded?.category || pending.category || "document";
    editTitle.value = decoded?.title || pending.title || "";
    editCreator.value = decoded?.creatorOrEvent || pending.creator || "";
    editLanguage.value = decoded?.language || "ENG";
    editDate.value = decoded?.date?.raw || "";
    editExtension.value = decoded?.extension || ext;
    editLivePreview.textContent = activeSuggestedName;
    editTitleError.hidden = true;
    editLangError.hidden = true;
    editDateError.hidden = true;

    // Reset disclosures & menus
    btnToggleWhy.setAttribute("aria-expanded", "false");
    whyPanel.hidden = true;
    btnToggleEdit.setAttribute("aria-expanded", "false");
    editGridPanel.hidden = true;
    overflowMenu.hidden = true;
    btnOverflowMenu.setAttribute("aria-expanded", "false");
    cancelConfirmBar.hidden = true;

    startCountdown(pending, currentSettings?.timeoutSeconds || 20);
    checkSmartContextPermission(pending.domain);

    // D1: Show "Apply to all N files" when 2+ downloads arrive within 2s from one site
    if (btnBatchRename) {
      const batchCount = pending.batchCount || 1;
      if (batchCount >= 2) {
        btnBatchRename.textContent = `Apply to all ${batchCount} files`;
        btnBatchRename.hidden = false;
      } else {
        btnBatchRename.hidden = true;
      }
    }

    announce(`Rename download prompt: ${pending.originalFilename} to ${activeSuggestedName}`);
    btnRenameDownload.focus();
  }

  function renderSkipped(info: SkippedInfo) {
    btnSkippedAction.hidden = true;
    const reason = info.reason;
    if (reason === "already_standard" || reason === "already-standard") {
      skippedReasonText.textContent = "Skipped: already in OpenPlate format.";
    } else if (reason === "other-extension") {
      skippedReasonText.textContent = "Skipped: download was initiated by another extension.";
    } else if (reason === "incognito") {
      skippedReasonText.textContent = "Skipped: incognito downloads are not renamed.";
    } else if (reason === "executable") {
      skippedReasonText.textContent = "Skipped: executable and installer files are protected.";
      btnSkippedAction.textContent = "Change setting";
      btnSkippedAction.hidden = false;
      btnSkippedAction.onclick = () => openOptionsTab("general");
    } else if (reason === "excluded_site" || reason === "site-excluded") {
      skippedReasonText.textContent = `Skipped: ${info.domain || "this site"} is in your excluded sites.`;
      btnSkippedAction.textContent = "Manage sites";
      btnSkippedAction.hidden = false;
      btnSkippedAction.onclick = () => openOptionsTab("sites");
    } else if (reason === "timeout-cancelled") {
      skippedReasonText.textContent = "Download cancelled: not approved in time (original file was not downloaded).";
    } else if (reason === "cancelled") {
      skippedReasonText.textContent = "Download cancelled before saving.";
    } else {
      skippedReasonText.textContent = "Skipped: OpenPlate naming is turned Off.";
    }
    announce(skippedReasonText.textContent);
  }

  function setState(state: PopupState, payload?: any) {
    currentState = state;
    stateIdle.hidden = state !== "idle";
    statePrompt.hidden = state !== "prompt";
    stateDone.hidden = state !== "done";
    stateSkipped.hidden = state !== "skipped";
    stateError.hidden = state !== "error";

    if (state !== "prompt") {
      stopCountdown();
    }

    if (state === "idle") {
      activePending = null;
      renderIdleRecent(currentSettings?.recentStandardizations || []);
    } else if (state === "prompt" && payload) {
      populatePrompt(payload as PendingDownloadRecord);
    } else if (state === "done") {
      const savedName = typeof payload === "string" ? payload : payload?.filename || activeSuggestedName;
      doneSavedName.textContent = savedName;
      announce(`Saved as ${savedName}`);
    } else if (state === "skipped") {
      renderSkipped((payload as SkippedInfo) || { reason: "mode_off" });
    } else if (state === "error") {
      announce("Couldn't suggest a name. Your download continues with its original name.");
    }
  }

  function openHistoryTab() {
    const url = getHistoryPageUrl();
    if (typeof chrome !== "undefined" && chrome.tabs?.create) {
      chrome.tabs.create({ url });
      return;
    }
    if (typeof window !== "undefined") {
      window.open(url, "_blank", "noopener,noreferrer");
    }
  }

  // Event Wiring: Header & Mode
  btnOptions.addEventListener("click", () => openOptionsTab());
  btnFooterSettings.addEventListener("click", () => openOptionsTab());
  btnOpenHistory.addEventListener("click", () => openHistoryTab());
  btnFooterHistory.addEventListener("click", () => openHistoryTab());

  modeTabs.forEach((tab, idx) => {
    tab.addEventListener("click", () => {
      const mode = tab.dataset.mode as "ask" | "auto" | "off";
      selectMode(mode);
    });

    tab.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        const dir = e.key === "ArrowRight" ? 1 : -1;
        const nextIdx = (idx + dir + modeTabs.length) % modeTabs.length;
        const nextTab = modeTabs[nextIdx];
        nextTab.focus();
        selectMode(nextTab.dataset.mode as "ask" | "auto" | "off");
      }
    });
  });

  // Event Wiring: Disclosures
  btnToggleWhy.addEventListener("click", () => {
    const expanded = btnToggleWhy.getAttribute("aria-expanded") === "true";
    btnToggleWhy.setAttribute("aria-expanded", String(!expanded));
    whyPanel.hidden = expanded;
  });

  let isPointerOver = false;
  let isFocused = false;
  let isEditOpen = false;

  function syncPauseState() {
    const nextPaused = isPointerOver || isFocused || isEditOpen;
    if (nextPaused === isPaused) return;
    isPaused = nextPaused;
    if (currentState === "prompt") {
      sendPortMessage(isPaused ? "pause" : "resume");
      updateTimeoutLabel();
    }
  }

  btnToggleEdit.addEventListener("click", () => {
    const expanded = btnToggleEdit.getAttribute("aria-expanded") === "true";
    btnToggleEdit.setAttribute("aria-expanded", String(!expanded));
    editGridPanel.hidden = expanded;
    isEditOpen = !expanded;
    if (!expanded) {
      validateEditGrid();
    }
    syncPauseState();
  });

  [editCategory, editTitle, editCreator, editLanguage, editDate].forEach((el) => {
    el.addEventListener("input", () => validateEditGrid());
    el.addEventListener("change", () => validateEditGrid());
  });

  // Event Wiring: Hover/Focus Timer Pause — sends pause/resume to service worker via port
  popupContainer.addEventListener("mouseenter", () => {
    isPointerOver = true;
    syncPauseState();
  });
  popupContainer.addEventListener("mouseleave", () => {
    isPointerOver = false;
    syncPauseState();
  });
  popupContainer.addEventListener("focusin", () => {
    isFocused = true;
    syncPauseState();
  });
  popupContainer.addEventListener("focusout", () => {
    isFocused = false;
    syncPauseState();
  });

  // Event Wiring: Prompt Actions
  async function handleConfirmRename() {
    if (!activePending) return;
    if (!editGridPanel.hidden) {
      const { valid } = validateEditGrid();
      if (!valid) return;
    }

    const chosenName = activeSuggestedName || activePending.suggestedFilename;

    try {
      if (typeof chrome !== "undefined" && chrome.runtime?.sendMessage) {
        const response = await chrome.runtime.sendMessage({
          type: "CONFIRM_DOWNLOAD",
          payload: {
            downloadId: activePending.downloadId,
            filename: chosenName,
            category: editCategory.value as PlateCategory,
            creator: editCreator.value.trim() || undefined,
            title: editTitle.value.trim() || undefined,
          },
        });
        if (!response?.success) {
          setState("error");
          return;
        }
      }
      currentSettings = await extensionStorage.getSettings();
      setState("done", chosenName);
    } catch {
      setState("error");
    }
  }

  async function handleKeepOriginal() {
    if (!activePending) return;
    const orig = activePending.originalFilename;
    try {
      if (typeof chrome !== "undefined" && chrome.runtime?.sendMessage) {
        await chrome.runtime.sendMessage({
          type: "CANCEL_DOWNLOAD",
          payload: { downloadId: activePending.downloadId },
        });
      }
      setState("done", orig);
    } catch {
      setState("error");
    }
  }

  btnRenameDownload.addEventListener("click", handleConfirmRename);
  btnBatchRename?.addEventListener("click", async () => {
    if (!activePending) return;
    if (!editGridPanel.hidden) {
      const { valid } = validateEditGrid();
      if (!valid) return;
    }
    const chosenName = activeSuggestedName || activePending.suggestedFilename;
    try {
      if (typeof chrome !== "undefined" && chrome.runtime?.sendMessage) {
        const res = await chrome.runtime.sendMessage({
          type: "CONFIRM_BATCH_DOWNLOAD",
          payload: { downloadId: activePending.downloadId, filename: chosenName },
        });
        if (!res?.success) {
          setState("error");
          return;
        }
      }
      setState("done", chosenName);
    } catch {
      setState("error");
    }
  });
  async function handleAbortDownload() {
    if (!activePending) return;
    const downloadId = activePending.downloadId;
    try {
      if (typeof chrome !== "undefined" && chrome.runtime?.sendMessage) {
        await chrome.runtime.sendMessage({
          type: "ABORT_DOWNLOAD",
          payload: { downloadId },
        });
      } else if (typeof chrome !== "undefined" && chrome.downloads?.cancel) {
        await chrome.downloads.cancel(downloadId);
      }
    } catch {
      // ignore
    }
    cancelConfirmBar.hidden = true;
    setState("idle");
  }

  btnKeepOriginal.addEventListener("click", handleKeepOriginal);
  btnCancelPrompt?.addEventListener("click", handleAbortDownload);

  // Enter = Rename & download when in prompt state
  const keydownHandler = (e: KeyboardEvent) => {
    if (currentState !== "prompt") return;
    if (e.key === "Escape") {
      overflowMenu.hidden = true;
      btnOverflowMenu.setAttribute("aria-expanded", "false");
      return;
    }
    if (e.key === "Enter") {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target === btnKeepOriginal ||
          target === btnCancelPrompt ||
          target === btnOverflowMenu ||
          target === btnToggleWhy ||
          target === btnToggleEdit ||
          overflowMenu.contains(target) ||
          cancelConfirmBar.contains(target))
      ) {
        return;
      }
      e.preventDefault();
      handleConfirmRename();
    }
  };
  document.addEventListener("keydown", keydownHandler);

  // Overflow Menu
  btnOverflowMenu.addEventListener("click", () => {
    const isOpen = !overflowMenu.hidden;
    overflowMenu.hidden = isOpen;
    btnOverflowMenu.setAttribute("aria-expanded", String(!isOpen));
  });

  menuCopyName.addEventListener("click", () => {
    copyToClipboard(activeSuggestedName);
    overflowMenu.hidden = true;
    btnOverflowMenu.setAttribute("aria-expanded", "false");
  });

  menuAlwaysAsk.addEventListener("click", async () => {
    if (activePending?.domain) {
      await extensionStorage.saveUserSiteOverride(activePending.domain, { mode: "ask" });
      await extensionStorage.removeExcludedSite(activePending.domain);
      announce(`Always ask enabled for ${activePending.domain}.`);
    }
    overflowMenu.hidden = true;
    btnOverflowMenu.setAttribute("aria-expanded", "false");
  });

  menuNeverRename.addEventListener("click", async () => {
    if (activePending?.domain) {
      await extensionStorage.addExcludedSite(activePending.domain);
      announce(`${activePending.domain} added to excluded sites.`);
    }
    overflowMenu.hidden = true;
    btnOverflowMenu.setAttribute("aria-expanded", "false");
    handleKeepOriginal();
  });

  menuCancelDownload.addEventListener("click", () => {
    overflowMenu.hidden = true;
    btnOverflowMenu.setAttribute("aria-expanded", "false");
    cancelConfirmBar.hidden = false;
    btnBackAbort.focus();
  });

  btnBackAbort.addEventListener("click", () => {
    cancelConfirmBar.hidden = true;
    btnRenameDownload.focus();
  });

  btnConfirmAbort.addEventListener("click", handleAbortDownload);

  // Smart context permission button
  btnAllowSmartContext.addEventListener("click", async () => {
    if (!activePending?.domain) return;
    if (typeof chrome !== "undefined" && chrome.permissions?.request) {
      try {
        const granted = await chrome.permissions.request({
          origins: [`https://${activePending.domain}/*`, `http://${activePending.domain}/*`],
        });
        if (granted) {
          smartContextBanner.hidden = true;
          announce(`Page title permission granted for ${activePending.domain}.`);
        }
      } catch {
        // ignore
      }
    }
  });

  async function clearLastEvent() {
    try {
      const session = (chrome?.storage as any)?.session;
      if (session?.remove) {
        await session.remove("lastEvent");
      }
    } catch {
      // ignore
    }
  }

  // Done / Skipped / Error buttons
  btnDoneCopy.addEventListener("click", () => copyToClipboard(doneSavedName.textContent || "", btnDoneCopy));
  btnDoneDismiss.addEventListener("click", () => setState("idle"));
  btnSkippedDismiss.addEventListener("click", async () => {
    await clearLastEvent();
    setState("idle");
  });
  btnErrorDismiss.addEventListener("click", async () => {
    await clearLastEvent();
    setState("idle");
  });

  // Initial Load
  currentSettings = await extensionStorage.getSettings();
  updateModeUI(currentSettings.globalMode);

  // Sync status & header avatar chip (never shows "Active" just for having a token)
  try {
    const syncInfo = await historySync.getSyncStatus();
    if (syncStatusPill) {
      syncStatusPill.textContent = syncInfo.label;
      syncStatusPill.title = syncInfo.description;
    }
    if (headerAccountChip) {
      const session = await extensionStorage.getAuthSession();
      if (session?.user?.email) {
        headerAccountChip.textContent = (session.user.name || session.user.email)[0].toUpperCase();
        headerAccountChip.title = session.user.email;
        headerAccountChip.hidden = false;
      } else {
        headerAccountChip.hidden = true;
      }
    }
  } catch {
    if (syncStatusPill) syncStatusPill.textContent = "Local only";
  }

  let pendingRecord: PendingDownloadRecord | null = null;
  try {
    if (typeof chrome !== "undefined" && chrome.runtime?.sendMessage) {
      const res = await chrome.runtime.sendMessage({ type: "GET_PENDING_DOWNLOADS" });
      if (res?.success && Array.isArray(res.pending) && res.pending.length > 0) {
        pendingRecord = res.pending[0];
      }
    } else {
      const all = await extensionStorage.getAllPendingDownloads();
      if (all.length > 0) {
        pendingRecord = all[0];
      }
    }
  } catch {
    // ignore
  }

  if (pendingRecord) {
    setState("prompt", pendingRecord);
  } else {
    // Check for recent skipped/error event within 60s
    let shownEvent = false;
    try {
      const session = (chrome?.storage as any)?.session;
      if (session?.get) {
        const res = await session.get("lastEvent");
        const ev = res?.lastEvent;
        if (ev && typeof ev.at === "number" && Date.now() - ev.at <= 60_000) {
          if (ev.kind === "error") {
            setState("error", ev);
            shownEvent = true;
          } else if (ev.kind === "skipped") {
            setState("skipped", { reason: ev.reason, originalName: ev.originalName });
            shownEvent = true;
          }
        }
      }
    } catch {
      // ignore
    }
    if (!shownEvent) {
      setState("idle");
    }
  }

  return {
    setState,
    getCurrentState: () => currentState,
    getSettings: () => currentSettings,
    destroy: () => {
      stopCountdown();
      disconnectPort();
      document.removeEventListener("keydown", keydownHandler);
    },
  };
}

const isTestEnv = typeof process !== "undefined" && Boolean(process.env?.JEST_WORKER_ID);
if (typeof document !== "undefined" && !isTestEnv && !(globalThis as any).__OPENPLATE_TEST__) {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      initPopup();
    });
  } else {
    initPopup();
  }
}
