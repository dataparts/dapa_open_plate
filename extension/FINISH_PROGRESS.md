# OpenPlate Browser Extension — Finishing Pass Progress

| Item | Status | Evidence |
|---|---|---|
| A1 | DONE | `service-worker.ts`: `PROMPT_HARD_CAP_MS=90_000`, `PendingActiveItem` with `remainingMs`/`lastResumedAt`/`fallbackAction`; `onConnect` handles pause/resume/get-remaining; port disconnect resumes with ≥5 s; `handleTimeout` applies `fallbackAction`. `popup.ts`: `startPromptPort()`, `syncPauseState()` using `isPointerOver`/`isFocused`/`isEditOpen`; Edit-grid open → pause; 500 ms polling countdown. |
| A2 | DONE | `service-worker.ts`: `writeLastEvent()` on all skip branches (other-extension, incognito, already-standard, executable, site-excluded, mode-off, error); `popup.ts`: reads `lastEvent` on load; shows State D/E for ≤60 s; dismiss clears via `clearLastEvent()`. No URLs/referrers stored. |
| A3 | DONE | `focus/extensionDownloadHandler.test.ts` tests 11–15: pause/resume, port-disconnect fallback, 90 s hard cap, all skip branches + `lastEvent`, error catch + `lastEvent`. **85 tests pass across 7 suites.** |
| B1 | DONE | `scripts/build-extension.js`: injects `externally_connectable.matches` from `OPENPLATE_WEB_URL` (maps `localhost→127.0.0.1`); injects `host_permissions` for single API origin; dev builds get `DEV_MANIFEST_KEY` (RSA-2048 DER); prod strips key. |
| B2 | DONE | `service-worker.ts`: `onMessageExternal` validates `sender.origin` exactly equals `getWebBaseUrl()`; validates shape; handles only `openplate-token-handoff` / `openplate-disconnect`; never logs token; replies `{ok:true}` or `{ok:false}`. |
| B3 | DONE | Worker verifies token with `GET /api/v1/auth/extension/session`; on 401 returns `{ok:false}`; stores session via `extensionStorage.setAuthSession()`; 401 maps to "Session expired, sign in again" in `syncStatus.ts`. |
| B4 | DONE | `frontend/src/services/extensionHandoff.ts` created. `AccountDashboardModal.tsx`: `canConnectExtension` state; "Connect browser extension" panel (hidden when `VITE_EXTENSION_ID` unset); states: not_connected/connecting/connected/failed; `handleConnectExtension()` sends token handoff; sign-out calls `sendBestEffortExtensionDisconnect()`. |
| B5 | DONE | `extensionAuth.signOut()` clears session without DELETE endpoint; documented in checklist. |
| B6 | DONE | `options.ts`: handles `expired` kind → signed-out box; handles token without email. Popup status pill: 401 → "Session expired, sign in again" via `syncStatus.ts`. |
| B7 | DONE | `focus/extensionHandoffAndFrontend.test.ts`: 6 tests — accepted/rejected origins, malformed messages, disconnect (no DELETE), sign-out (no DELETE), Connect-control visibility. All pass. |
| C1 | DONE | `scripts/build-extension.js` adds `host_permissions: ["${apiOrigin}/*"]` from `OPENPLATE_API_URL`. CORS in `src/index.ts` only allows configured web origins; `chrome-extension://` is not an allowed origin — host_permissions handles direct API calls instead. |
| C2 | DONE | `scripts/build-extension.js` fails production build (NODE_ENV=production) with clear messages if `OPENPLATE_WEB_URL` or `OPENPLATE_API_URL` unset or contain localhost; scans `dist` for localhost references. |
| C3 | DONE | `manifest.json` uses `optional_host_permissions`; `popup.ts` requests per-origin only. |
| D1 | DONE | `popup.html`: `<button id="btnBatchRename">` (initially hidden). `popup.ts`: `populatePrompt()` shows button with count when `batchCount >= 2`; sends `CONFIRM_BATCH_DOWNLOAD`. `service-worker.ts`: handles `CONFIRM_BATCH_DOWNLOAD`. |
| D2 | DONE | `options.html` documents conflicting download-renaming extension behavior. |
| D3 | DONE | `options.html` "Part 3" reference removed; `historySync.ts` and `types.ts` comments are code-only (not shipped as UI text). |
| D4 | DONE | `detectContext.ts`: `extractHostname()` handles `chrome-extension://`, `file://`, `about:`, `data:`, malformed URLs → `"local"`. `focus/extensionDetectContext.test.ts` test 28 covers all cases. 30 tests pass. |
| D5 | DONE | `focus/extensionTokensDrift.test.ts`: ~37 shared tokens checked; `--text-muted` AA override documented. 2 tests pass. |
| D6 | DONE | `extension/PRE_SUBMISSION_CHECKLIST.md`: updated with handoff token section, single API host permission, localhost workaround, production build instructions, privacy disclosures, best-effort sign-out. |
| E1 | DONE | `scripts/qa-server.js`: primary (127.0.0.1:7331) + secondary (127.0.0.1:7332) cross-origin servers; 11 download routes. `extension/qa/index.html`: 17-scenario QA page with batch, blob, cross-origin, and manual scenarios. `package.json`: `"extension:qa": "node scripts/qa-server.js"` added. |
| E2 | SKIPPED | Playwright + Chrome extension automation is unreliable in headless mode (MV3 service workers + `--load-extension` require headed Chrome). Manual QA guide in E4 covers all 17 scenarios instead. |
| E3 | DONE | `extension/QA_RESULTS.md` written with 17-row scenario table, unit test summary, build summary, known limitations, and backend requirements. |
| E4 | DONE | 10-step "Run it yourself" guide in `extension/QA_RESULTS.md` under the "How to Run" section. |
| F  | DONE | All checks passed: TypeScript clean (0 errors), 85 unit tests pass (7 suites), extension build successful, frontend build successful. See F summary below. |

## F — Final Check Summary

```
TypeScript:      npx tsc -p extension/tsconfig.json --noEmit   → 0 errors
Tests (7 suites, 85 tests):
  PASS focus/extensionTokensDrift.test.ts         (8.3 s)
  PASS focus/extensionDetectContext.test.ts        (8.8 s)
  PASS focus/extensionDownloadHandler.test.ts      (9.9 s)
  PASS focus/extensionHandoffAndFrontend.test.ts   (11.0 s)
  PASS focus/extensionPopupAndOptionsUI.test.ts    (12.1 s)
  PASS focus/extensionParity.test.ts               (14.0 s)
  PASS focus/extensionPart3SyncAndHardening.test.ts (14.3 s)
  Total: 85 passed, 0 failed

Extension build: npm run extension:build           → extension/dist/ ✅
Frontend build:  cd frontend && npm run build      → 1617 modules, 8.77 s ✅
  Fixed: AccountDashboardModal.tsx had stale emailPasswordEnabled/sessionExpiryDays
  fields in AuthConfigResponse initial state (left by previous partial run) — removed.
```
