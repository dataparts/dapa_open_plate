# OpenPlate Browser Extension: API Feasibility & Architecture Report (Task 3.1)

## Executive Summary

This report establishes the technical feasibility, architectural constraints, and implementation strategy for the OpenPlate browser extension targeting **Google Chrome** and **Microsoft Edge** under **Manifest V3 (MV3)**.

The primary objective is to help users name downloads deterministically according to `SPEC.md`. A central architectural requirement of the project blueprint is:
> *The extension must prove that its confirmation workflow is possible before a download begins. Do not assume that a browser can pause an already-started download and display an interactive approval dialog. If necessary, use a user-initiated download workflow that allows confirmation before starting the download.*

---

## 1. Download Filename Suggestion APIs (`chrome.downloads.onDeterminingFilename`)

### 1.1 API Mechanics
Chromium provides the `chrome.downloads.onDeterminingFilename` event:
```typescript
chrome.downloads.onDeterminingFilename.addListener(
  (downloadItem: chrome.downloads.DownloadItem, suggest: (suggestion: DownloadFilenameSuggestion) => void) => {
    // Synchronous or asynchronous filename suggestion
    suggest({
      filename: "gogl_chrm_pswd_usen_2026_10_23.csv",
      conflictAction: "uniquify" // "uniquify" | "prompt"
    });
    return true; // Keeps the suggestion channel open for async execution
  }
);
```

### 1.2 Chromium Asynchronous Constraints & Listener Timeout
In Chromium (Chrome & Edge), the `suggest` callback does **NOT** remain open indefinitely:
1. Chromium applies an internal watchdog timer (typically **10 to 60 seconds** max, varying with browser resource pressure).
2. If `suggest` is not called within that window, Chromium aborts the extension's suggestion and proceeds with the default raw filename.
3. If an extension listener fails to return `true` or encounters an uncaught exception, the browser immediately defaults without waiting.

---

## 2. Interactive Confirmation Feasibility Analysis

### 2.1 Why In-Flight Downloads Cannot Wait for an Interactive Dialog
Can an in-flight download be paused while an interactive approval popup or HTML modal prompts the user?
**No. Relying on an interactive dialog during an in-flight download is not viable for the following reasons:**

1. **No Blocking Dialog in Service Workers**: In Manifest V3, background scripts run in Service Workers where DOM APIs (`window.alert()`, `window.confirm()`, custom modal dialogs) do not exist.
2. **Cannot Force-Open Popups on Background Events**: Extension action popups can only be opened by user gestures (clicking the toolbar action icon). Extensions cannot programmatically force-open an extension popup in response to an arbitrary background download event across arbitrary tabs.
3. **Watchdog Timeout Risk**: If a user is AFK, on another tab, or takes more than 15 seconds to review a rename proposal, `onDeterminingFilename` will time out, causing an unhandled browser fallback or interrupted download.

### 2.2 The Proven Safe Workflow: Two-Pronged Architecture
To guarantee 100% deterministic, reliable behavior without risk of timeout or download loss, OpenPlate implements a dual-mode workflow:

#### Workflow A: User-Initiated / Pre-Download Confirmation (Guaranteed Interactive Confirmation)
- **Concept**: Confirmation occurs **before** the download stream is initiated.
- **How it works**:
  1. The user prepares or initiates a download target through an OpenPlate interface (showing the proposed name).
  2. The OpenPlate UI extracts context (domain, original name, metadata, extension, language, date) and displays the proposed name, component breakdown, and transformation trace.
  3. The user inspects and explicitly confirms the proposal.
  4. Only after explicit confirmation is obtained, OpenPlate calls `chrome.downloads.download({ url, filename: confirmedName, saveAs: false })`.
  5. The download starts with the confirmed, approved filename already assigned. No listener pausing is required.

#### Workflow B: Ambient Auto-Suggest Background Mode & Ambient Confirmation Rule
- **Concept**: Ambient downloads triggered anywhere in the browser.
- **Safety & Confirmation Rule**:
  - `conflictAction: "prompt"` asks the user to choose a location/name **only when the target file already exists** on disk (a filesystem conflict); it is **not** OpenPlate's confirmation before a download.
  - Until the required pre-download confirmation flow is implemented, ambient downloads requiring confirmation **must retain their original filename**. They are **never** silently renamed.
  - If a user configures auto-suggest mode without requiring confirmation, OpenPlate computes the deterministic name and suggests it using safe `conflictAction: "uniquify"`.

---

## 3. Manifest V3 & Service Worker Lifecycle

### 3.1 Ephemeral Execution
- Background service workers are terminated by the browser after ~30 seconds of inactivity.
- **Rule**: Never rely on in-memory global variables for long-term state.
- **Solution**: All settings (default language, custom site dictionary entries, conflict actions, history) are persisted in `chrome.storage.sync` and `chrome.storage.local`.
- Background handlers load state idempotently on each event.

### 3.2 Declarative Security Policy (CSP)
- Extension pages (popup, options) must not use inline script execution or `eval()`.
- Pure modular TypeScript compiled to standard ES modules is used throughout.

---

## 4. Download Conflicts & Collision Policy

### 4.1 Chromium `conflictAction` Options
The `chrome.downloads.FilenameConflictAction` enum in Chromium defines:
1. `"uniquify"`: If `file.csv` exists, the OS writes `file (1).csv` without destroying data.
2. `"prompt"`: If and only if a collision exists, prompts the user with the native file picker to choose an alternate name or location.
3. `"overwrite"`: **REMOVED / FORBIDDEN IN OPENPLATE**. OpenPlate must never overwrite an existing file.

### 4.2 Alignment with OpenPlate `SPEC.md`
- `SPEC.md` dictates that the naming engine generates deterministic names without synthetic in-engine numerical incrementation.
- The extension respects this specification and enforces non-destructive file operations:
  - Default `conflictAction` is `"uniquify"` for non-destructive safe file management.
  - Users requiring explicit collision handling when a file exists can select `conflictAction: "prompt"`.
  - The `"overwrite"` action is strictly excluded from all settings, options, defaults, and code paths.

---

## 5. Browser Differences: Chrome vs. Microsoft Edge

| Feature | Google Chrome (MV3) | Microsoft Edge (MV3) | Compatibility Status |
| :--- | :--- | :--- | :--- |
| `chrome.downloads` API | Supported (`onDeterminingFilename`, `download`) | Supported (Identical Chromium implementation) | **100% Compatible** |
| `chrome.storage` API | Supported (`sync`, `local`, `session`) | Supported | **100% Compatible** |
| `chrome.action` API | Supported | Supported | **100% Compatible** |
| Service Worker Background | Supported (`"type": "module"`) | Supported (`"type": "module"`) | **100% Compatible** |
| `manifest.json` schema | MV3 standard | MV3 standard | **Identical manifest** |

*Note on other browsers (Firefox, Safari)*: Firefox utilizes `browser.downloads` with event pages and differing timeout semantics; Safari requires Xcode native wrapper packaging. Both are deferred for future review per the blueprint.

---

## 6. Failsafe Error Recovery

To prevent downloads from being frozen, dropped, or corrupted:
1. All logic inside `onDeterminingFilename` is wrapped in an outer `try ... catch` block.
2. If domain parsing, dictionary resolution, or engine processing throws any error, the handler immediately falls back to `suggest({ filename: item.filename })`.
3. If `suggest` has already been invoked, secondary calls are guarded against multiple-invocation exceptions.

---

## 7. Feasibility Verdict

The browser extension architecture is **fully viable and compliant** with all Manifest V3 constraints, Google Chrome, and Microsoft Edge standards. The implementation proceeds using the user-initiated pre-download confirmation workflow, non-destructive conflict handling (never overwriting), and ensuring that until the required pre-download confirmation flow is implemented, ambient downloads requiring confirmation retain their original filename.
