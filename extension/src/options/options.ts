/**
 * OpenPlate Options Controller (Part 2)
 * Left-nav sections: General, Sites, Naming, Account & sync, Privacy, About.
 * Instant save with visible feedback and Reset to defaults with confirmation.
 */

import { getWebBaseUrl } from "../config/appConfig";
import { extensionAuth } from "../auth/extensionAuth";
import { historySync } from "../sync/historySync";
import { extensionStorage } from "../storage/extensionStorage";
import {
  DEFAULT_EXTENSION_SETTINGS,
  DownloadNamingMode,
  ExtensionSettings,
  FilenameConflictAction,
} from "../storage/types";

const SECTION_META: Record<string, { title: string; subtitle: string }> = {
  general: {
    title: "General",
    subtitle: "Download naming mode, prompt timeout, and file protection.",
  },
  sites: {
    title: "Sites",
    subtitle: "Manage excluded domains, remembered choices, and smart-context permissions.",
  },
  naming: {
    title: "Naming",
    subtitle: "Read-only OpenPlate Spec 3.0 standard reference.",
  },
  account: {
    title: "Account & sync",
    subtitle: "Cloud account connection and history sync status.",
  },
  privacy: {
    title: "Privacy",
    subtitle: "Clear breakdown of what is read, stored locally, or synced.",
  },
  about: {
    title: "About",
    subtitle: "Extension version and OpenPlate project resources.",
  },
};

export async function initOptions(): Promise<void> {
  const navBtns = Array.from(document.querySelectorAll<HTMLButtonElement>(".nav-btn"));
  const sections = Array.from(document.querySelectorAll<HTMLElement>(".options-section"));
  const sectionHeading = document.getElementById("sectionHeading") as HTMLElement;
  const sectionSubheading = document.getElementById("sectionSubheading") as HTMLElement;
  const saveFeedback = document.getElementById("saveFeedback") as HTMLElement;

  // General controls
  const selectGlobalMode = document.getElementById("selectGlobalMode") as HTMLSelectElement;
  const inputTimeoutSeconds = document.getElementById("inputTimeoutSeconds") as HTMLInputElement;
  const selectFallbackAction = document.getElementById("selectFallbackAction") as HTMLSelectElement;
  const selectConflictAction = document.getElementById("selectConflictAction") as HTMLSelectElement;
  const chkIncludeExecutables = document.getElementById("chkIncludeExecutables") as HTMLInputElement;

  // Sites controls
  const inputExcludedDomain = document.getElementById("inputExcludedDomain") as HTMLInputElement;
  const btnAddExcluded = document.getElementById("btnAddExcluded") as HTMLButtonElement;
  const excludedSitesList = document.getElementById("excludedSitesList") as HTMLElement;
  const rememberedSitesList = document.getElementById("rememberedSitesList") as HTMLElement;
  const inputSmartDomain = document.getElementById("inputSmartDomain") as HTMLInputElement;
  const btnAddSmartContext = document.getElementById("btnAddSmartContext") as HTMLButtonElement;
  const smartContextList = document.getElementById("smartContextList") as HTMLElement;

  // Reset controls
  const btnResetDefaults = document.getElementById("btnResetDefaults") as HTMLButtonElement;
  const resetConfirmBox = document.getElementById("resetConfirmBox") as HTMLElement;
  const btnConfirmReset = document.getElementById("btnConfirmReset") as HTMLButtonElement;
  const btnCancelReset = document.getElementById("btnCancelReset") as HTMLButtonElement;

  // About
  const aboutVersion = document.getElementById("aboutVersion") as HTMLElement;

  let saveTimer: ReturnType<typeof setTimeout> | null = null;
  function showSaved(msg = "Saved") {
    saveFeedback.textContent = msg;
    saveFeedback.hidden = false;
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      saveFeedback.hidden = true;
    }, 2000);
  }

  function activateSection(key: string) {
    const target = SECTION_META[key] ? key : "general";
    navBtns.forEach((btn) => {
      const isActive = btn.dataset.section === target;
      btn.classList.toggle("active", isActive);
      btn.setAttribute("aria-selected", String(isActive));
    });
    sections.forEach((sec) => {
      sec.hidden = sec.id !== `sec-${target}`;
    });
    sectionHeading.textContent = SECTION_META[target].title;
    sectionSubheading.textContent = SECTION_META[target].subtitle;
  }

  navBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const sec = btn.dataset.section || "general";
      activateSection(sec);
    });
  });

  function renderSites(settings: ExtensionSettings) {
    // 1. Excluded sites
    const excluded = settings.excludedSites || [];
    if (excluded.length === 0) {
      excludedSitesList.innerHTML = `<p class="empty-list">No excluded sites.</p>`;
    } else {
      excludedSitesList.innerHTML = "";
      excluded.forEach((domain) => {
        const row = document.createElement("div");
        row.className = "list-item";
        row.innerHTML = `
          <div class="list-item-main">
            <span class="list-item-title">${domain}</span>
            <span class="list-item-sub">Never rename on this site</span>
          </div>
        `;
        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "btn-secondary btn-sm";
        delBtn.textContent = "Remove";
        delBtn.addEventListener("click", async () => {
          await extensionStorage.removeExcludedSite(domain);
          const updated = await extensionStorage.getSettings();
          renderSites(updated);
          showSaved();
        });
        row.appendChild(delBtn);
        excludedSitesList.appendChild(row);
      });
    }

    // 2. Remembered per-site choices
    const overrides = settings.siteOverrides || {};
    const overrideKeys = Object.keys(overrides);
    if (overrideKeys.length === 0) {
      rememberedSitesList.innerHTML = `<p class="empty-list">No remembered per-site choices yet.</p>`;
    } else {
      rememberedSitesList.innerHTML = "";
      overrideKeys.forEach((domain) => {
        const ov = overrides[domain];
        const summaryParts: string[] = [];
        if (ov.mode) summaryParts.push(`mode: ${ov.mode}`);
        if (ov.category) summaryParts.push(`category: ${ov.category}`);
        if (ov.creator) summaryParts.push(`creator: ${ov.creator}`);
        if (ov.title) summaryParts.push(`title: ${ov.title}`);

        const row = document.createElement("div");
        row.className = "list-item";
        row.innerHTML = `
          <div class="list-item-main">
            <span class="list-item-title">${domain}</span>
            <span class="list-item-sub">${summaryParts.join(" · ") || "Saved site preference"}</span>
          </div>
        `;
        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "btn-secondary btn-sm";
        delBtn.textContent = "Delete";
        delBtn.addEventListener("click", async () => {
          const cur = await extensionStorage.getSettings();
          const nextOverrides = { ...cur.siteOverrides };
          delete nextOverrides[domain];
          const updated = await extensionStorage.saveSettings({ siteOverrides: nextOverrides });
          renderSites(updated);
          showSaved();
        });
        row.appendChild(delBtn);
        rememberedSitesList.appendChild(row);
      });
    }

    // 3. Smart-context grants
    const smartSites = settings.smartContextSites || [];
    if (smartSites.length === 0) {
      smartContextList.innerHTML = `<p class="empty-list">No smart-context site grants.</p>`;
    } else {
      smartContextList.innerHTML = "";
      smartSites.forEach((domain) => {
        const row = document.createElement("div");
        row.className = "list-item";
        row.innerHTML = `
          <div class="list-item-main">
            <span class="list-item-title">${domain}</span>
            <span class="list-item-sub">Page title fallback enabled</span>
          </div>
        `;
        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "btn-secondary btn-sm";
        delBtn.textContent = "Remove";
        delBtn.addEventListener("click", async () => {
          const cur = await extensionStorage.getSettings();
          const next = (cur.smartContextSites || []).filter((s) => s !== domain);
          const updated = await extensionStorage.saveSettings({ smartContextSites: next });
          renderSites(updated);
          showSaved();
        });
        row.appendChild(delBtn);
        smartContextList.appendChild(row);
      });
    }
  }

  function populateForm(settings: ExtensionSettings) {
    selectGlobalMode.value = extensionStorage.normalizeMode(settings.globalMode);
    inputTimeoutSeconds.value = String(settings.timeoutSeconds || 20);
    selectFallbackAction.value = settings.fallbackAction === "rename" ? "rename" : "cancel";
    selectConflictAction.value = settings.conflictAction || "uniquify";
    chkIncludeExecutables.checked = Boolean(settings.includeExecutables);
    renderSites(settings);
  }

  // Event listeners for General (instant save)
  selectGlobalMode.addEventListener("change", async () => {
    await extensionStorage.saveSettings({ globalMode: selectGlobalMode.value as DownloadNamingMode });
    showSaved();
  });

  inputTimeoutSeconds.addEventListener("change", async () => {
    const val = Math.max(10, Math.min(60, Number(inputTimeoutSeconds.value) || 20));
    inputTimeoutSeconds.value = String(val);
    await extensionStorage.saveSettings({ timeoutSeconds: val });
    showSaved();
  });

  selectFallbackAction.addEventListener("change", async () => {
    await extensionStorage.saveSettings({
      fallbackAction: selectFallbackAction.value === "rename" ? "rename" : "cancel",
    });
    showSaved();
  });

  selectConflictAction.addEventListener("change", async () => {
    await extensionStorage.saveSettings({
      conflictAction: selectConflictAction.value as FilenameConflictAction,
    });
    showSaved();
  });

  chkIncludeExecutables.addEventListener("change", async () => {
    await extensionStorage.saveSettings({ includeExecutables: chkIncludeExecutables.checked });
    showSaved();
  });

  // Sites actions
  btnAddExcluded.addEventListener("click", async () => {
    const clean = inputExcludedDomain.value.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0];
    if (!clean) return;
    await extensionStorage.addExcludedSite(clean);
    inputExcludedDomain.value = "";
    renderSites(await extensionStorage.getSettings());
    showSaved();
  });

  btnAddSmartContext.addEventListener("click", async () => {
    const clean = inputSmartDomain.value.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0];
    if (!clean) return;
    if (typeof chrome !== "undefined" && chrome.permissions?.request) {
      try {
        await chrome.permissions.request({ origins: [`https://${clean}/*`, `http://${clean}/*`] });
      } catch {
        // continue saving preference; popup State F handles missing permission if declined
      }
    }
    const cur = await extensionStorage.getSettings();
    const list = cur.smartContextSites || [];
    if (!list.includes(clean)) {
      await extensionStorage.saveSettings({ smartContextSites: [...list, clean] });
    }
    inputSmartDomain.value = "";
    renderSites(await extensionStorage.getSettings());
    showSaved();
  });

  // Reset to defaults
  btnResetDefaults.addEventListener("click", () => {
    resetConfirmBox.hidden = false;
  });
  btnCancelReset.addEventListener("click", () => {
    resetConfirmBox.hidden = true;
  });
  btnConfirmReset.addEventListener("click", async () => {
    const reset = await extensionStorage.saveSettings({
      ...DEFAULT_EXTENSION_SETTINGS,
      recentStandardizations: (await extensionStorage.getSettings()).recentStandardizations,
    });
    resetConfirmBox.hidden = true;
    populateForm(reset);
    showSaved("Reset to defaults");
  });

  // Configured website links (no hard-coded localhost in HTML)
  const webBase = getWebBaseUrl();
  const linkWebDocs = document.getElementById("linkWebDocs") as HTMLAnchorElement | null;
  const linkWebSignIn = document.getElementById("linkWebSignIn") as HTMLAnchorElement | null;
  const linkWebAbout = document.getElementById("linkWebAbout") as HTMLAnchorElement | null;
  if (linkWebDocs) linkWebDocs.href = webBase;
  if (linkWebSignIn) linkWebSignIn.href = webBase;
  if (linkWebAbout) linkWebAbout.href = webBase;

  // Account & sync elements
  const accountSignedOutBox = document.getElementById("accountSignedOutBox") as HTMLElement | null;
  const accountSignedInBox = document.getElementById("accountSignedInBox") as HTMLElement | null;
  const optionsSyncPill = document.getElementById("optionsSyncPill") as HTMLElement | null;
  const accountUserEmail = document.getElementById("accountUserEmail") as HTMLElement | null;
  const accountSyncLabel = document.getElementById("accountSyncLabel") as HTMLElement | null;
  const btnSyncNow = document.getElementById("btnSyncNow") as HTMLButtonElement | null;
  const btnSignOut = document.getElementById("btnSignOut") as HTMLButtonElement | null;

  async function renderAccountSection() {
    const session = await extensionStorage.getAuthSession();
    const statusInfo = await historySync.getSyncStatus();
    if (optionsSyncPill) optionsSyncPill.textContent = statusInfo.label;

    if (statusInfo.kind === "expired") {
      if (accountSignedOutBox) accountSignedOutBox.hidden = false;
      if (accountSignedInBox) accountSignedInBox.hidden = true;
      return;
    }

    if (session?.user?.email || session?.token) {
      if (accountSignedOutBox) accountSignedOutBox.hidden = true;
      if (accountSignedInBox) accountSignedInBox.hidden = false;
      if (accountUserEmail) accountUserEmail.textContent = session.user?.email || "Connected account";
      if (accountSyncLabel) accountSyncLabel.textContent = statusInfo.label;
    } else {
      if (accountSignedOutBox) accountSignedOutBox.hidden = false;
      if (accountSignedInBox) accountSignedInBox.hidden = true;
    }
  }

  btnSyncNow?.addEventListener("click", async () => {
    if (accountSyncLabel) accountSyncLabel.textContent = "Syncing...";
    await historySync.sync();
    await renderAccountSection();
  });

  btnSignOut?.addEventListener("click", async () => {
    await extensionAuth.signOut();
    await renderAccountSection();
    showSaved("Signed out");
  });

  // About version
  if (typeof chrome !== "undefined" && chrome.runtime?.getManifest) {
    try {
      aboutVersion.textContent = chrome.runtime.getManifest().version || "1.0.0";
    } catch {
      aboutVersion.textContent = "1.0.0";
    }
  }

  const initialHash = typeof window !== "undefined" ? window.location.hash.replace("#", "") : "";
  if (initialHash && SECTION_META[initialHash]) {
    activateSection(initialHash);
  }

  const settings = await extensionStorage.getSettings();
  populateForm(settings);
  await renderAccountSection();
}

const isTestEnv = typeof process !== "undefined" && Boolean(process.env?.JEST_WORKER_ID);
if (typeof document !== "undefined" && !isTestEnv && !(globalThis as any).__OPENPLATE_TEST__) {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      initOptions();
    });
  } else {
    initOptions();
  }
}
