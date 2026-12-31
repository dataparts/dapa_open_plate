# OpenPlate Browser Extension — Pre-Submission Checklist

> **Note:** Internal readiness checklist only. Do not submit or claim a store listing until manual QA and production URL configuration are completed.

## 1. Single-Purpose Statement
OpenPlate standardizes browser download filenames into the deterministic OpenPlate Spec 3.0 format (`<category>_<clear_full_word_title>[_<creator_or_event>]_<LANG>_<YYYY_MM_DD>.<extension>`) before files are saved to disk.

## 2. Permission Justifications (Least Privilege)
- **`downloads`**: Required to intercept `chrome.downloads.onDeterminingFilename` so OpenPlate can propose standardized filenames before saving, and to cancel a download if the user explicitly confirms cancellation.
- **`storage`**: Required to store user mode preferences (`Ask each time`, `Auto`, `Off`), excluded sites, per-site rules, and local recent filename history (`chrome.storage.sync` / `chrome.storage.local`), plus transient pending download state and skip/error events (`chrome.storage.session`).
- **`host_permissions` (single configured API origin, e.g. `https://api.openplate.example/*`)**: Required because the OpenPlate backend CORS policy (`src/index.ts`) only allows configured web origins and does not whitelist `chrome-extension://` origins. Restricted strictly to the single configured API origin (no wildcard).
- **`optional_host_permissions` (`http://*/*`, `https://*/*`)**: Requested **only** per-origin at runtime when a user explicitly opts into page-title smart context for a specific domain. Never requested on install or for all sites at once.
- **`externally_connectable` (configured web origin only)**: Allows the signed-in OpenPlate website to send a session token handoff (`openplate-token-handoff`) or disconnect signal (`openplate-disconnect`) to the extension. (In local dev builds, `localhost` is mapped to `127.0.0.1` because Chrome rejects `localhost` in `externally_connectable` match patterns.)

## 3. Privacy Disclosure (Matches Actual Data Flow)
- **Read locally**: Download filename, MIME type, download URL host, and referrer host during `onDeterminingFilename` (plus active tab title only on domains where the user explicitly granted per-origin host permission).
- **Stays on device**: Page URLs, referrers, page titles, per-site rules, excluded domains, skip/error events, and local history never leave the browser.
- **Sent over network**: Nothing is sent in local-only mode. When signed in via website token handoff (`chrome.storage.local`), the extension verifies the bearer token against `GET /api/v1/auth/extension/session` and syncs only standardized filename metadata (`id`, `rawName`, `standardizedName`, `domain`, `mode`, `isCanonical`, `createdAt`) — never URLs, referrers, page titles, or file contents. Signing out on the website sends a best-effort `openplate-disconnect` message to clear local extension auth state; server-side token revocation requires a backend change, so the token remains valid until its expiry if not revoked.
- **No remote code**: All scripts, engine rules, styles, and fonts (`Inter`, `JetBrains Mono`) are bundled locally inside the extension package.

## 4. Required Store Screenshots
1. Popup — Prompt state (`Rename this download?` with color-coded filename and confidence badge)
2. Popup — Edit grid expanded (`Category`, `Title`, `Creator`, `Language`, `Date`, `Extension` + live preview)
3. Popup — Idle state (recent 3 renamed files + mode segmented control)
4. Options page — General & Sites sections
5. Welcome page — Onboarding 3-step overview

## 5. Build & Load Unpacked Steps
1. For production builds, both `OPENPLATE_WEB_URL` and `OPENPLATE_API_URL` must be set to non-localhost origins (`NODE_ENV=production` fails if unset or if `localhost` appears in `dist`):
   ```bash
   NODE_ENV=production OPENPLATE_WEB_URL=https://app.example.com OPENPLATE_API_URL=https://api.example.com npm run extension:build
   ```
   (Dev builds default to `http://localhost:5173` / `http://127.0.0.1:5173` and `http://localhost:3000`, and include a dev-only `key` in `manifest.json` which is stripped in production builds.)
2. Open `chrome://extensions` (or `edge://extensions`).
3. Enable **Developer mode**.
4. Click **Load unpacked** and select `extension/dist/`.
