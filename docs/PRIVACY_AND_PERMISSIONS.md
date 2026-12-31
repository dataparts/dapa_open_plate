# OpenPlate Browser Extension: Privacy and Permissions Specification (Task 3.10)

This document provides a comprehensive privacy and permissions audit for the OpenPlate browser extension (Manifest V3), detailing every requested permission, explaining how the principle of least privilege is enforced, and documenting on-device privacy protections.

---

## 1. Permission Breakdown & Justifications

OpenPlate declares only the absolute minimum permissions necessary to deliver deterministic, non-destructive download naming:

| Permission | Scope | Justification & Exact Use |
| :--- | :--- | :--- |
| `downloads` | Chrome/Edge Downloads API | Required to intercept ambient browser downloads (`chrome.downloads.onDeterminingFilename`) when enabled, provide timeout-safe naming suggestions with non-destructive collision handling (`uniquify`, `prompt`), and trigger confirmed downloads (`chrome.downloads.download`). |
| `storage` | Chrome/Edge Storage API | Required to persist user naming preferences and per-site rules in `chrome.storage.sync` (synced across browser instances), and local standardization history in `chrome.storage.local` (persisting across browser restarts on device). |
| `activeTab` | Temporary Tab Context on Click | Required only when the user invokes the extension popup via user gesture to inspect the current tab's hostname (`url`) and page title (`title`) to determine the place code and domain dictionary context. |

---

## 2. Permissions Explicitly Avoided (Principle of Least Privilege)

OpenPlate strictly refrains from requesting broad or unnecessary browser permissions:

- **No Broad Host Permissions (`<all_urls>`, `*://*/*`, `https://*/*`):**
  OpenPlate does NOT request background network access to all websites.
- **No Broad `tabs` Permission:**
  OpenPlate does not monitor background browsing or read tab URLs outside the explicitly invoked popup (`activeTab` on user click).
- **No Content Scripts:**
  OpenPlate does not inject JavaScript or CSS into web pages. Page DOM and internal data cannot be read or modified by the extension.
- **No Network Interception (`webRequest`, `webRequestBlocking`, `declarativeNetRequest`):**
  OpenPlate does not monitor, modify, or inspect web requests or HTTP headers.
- **No Cookie or Storage Access (`cookies`):**
  OpenPlate does not access user cookies, session tokens, or site credentials.
- **No Native Messaging or Management (`nativeMessaging`, `management`):**
  OpenPlate does not communicate with external native host binaries or inspect other extensions.

---

## 3. 100% Local Processing & Zero External Network Calls

- **Pure On-Device Architecture:**
  The entire OpenPlate naming engine (`tokenizer`, `rules`, `siteDictionary`, `keywordRules`, `generator`) is bundled directly in the extension. All filename parsing and standardizations occur synchronously in the local service worker or popup context.
- **Zero Server Communication:**
  The extension contains zero `fetch()`, `XMLHttpRequest()`, or `WebSocket` calls. No external servers or cloud endpoints are contacted.
- **No File Content Inspection or Upload:**
  OpenPlate operates exclusively on download metadata: the proposed filename, extension, and website domain. OpenPlate **never** inspects, reads, or transmits the byte contents of any file.

---

## 4. Telemetry, Sensitive Data Protection & Log Sanitization

- **No Remote Telemetry or Tracking:**
  The extension contains no analytics trackers, tracking pixels, crash reporters, or third-party SDKs.
- **Sanitized Local Logging:**
  In debug and error-handling code paths, filenames, URLs, and error messages are passed through `sanitizeForLogging()`, which automatically strips:
  - Query parameters containing credentials or tokens (`token`, `auth`, `password`, `key`, `secret`, `session`).
  - Embedded basic authentication credentials (`//user:password@host`).
  - Personal email addresses (`[REDACTED_EMAIL]`).
- **Local History Control (Task 3.9):**
  - Download standardization history is stored exclusively in `chrome.storage.local`.
  - Users have complete control to search, export (JSON/CSV), or wipe this history at any time.
  - Wiping extension history removes only OpenPlate records and never modifies or deletes downloaded files on the user's computer.

---

## 5. Non-Destructive Download Safety Invariant

- OpenPlate **never overwrites** existing files.
- The `conflictAction` configuration supports only `uniquify` (default non-destructive automatic counter) or `prompt` (prompt user for destination/filename on collision).
- The `overwrite` flag is completely removed from all storage types, defaults, and download execution calls.
- In `suggest` mode, ambient downloads retain their original filename until the user explicitly confirms a renamed download.
