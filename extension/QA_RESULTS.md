# OpenPlate Browser Extension — QA Results

> **Generated:** 2026-11-25<br>
> **Extension build:** `npm run extension:build`<br>
> **Extension source:** `extension/src/`<br>
> **Test framework:** Jest + ts-jest (85 unit tests, 7 suites — all passing)

---

## How to Run the QA Suite Yourself

```
# 1. Build the extension
npm run extension:build

# 2. Load in Chrome/Edge
#    chrome://extensions → Enable Developer mode → Load unpacked → select extension/dist/

# 3. Start the QA server (two origins on 7331 and 7332)
npm run extension:qa

# 4. Open the QA page
#    http://127.0.0.1:7331

# 5. Click each button on the QA page and observe the popup

# 6. For the website handoff test (Scenario 17):
#    npm run dev  (in another terminal)
#    Open http://127.0.0.1:5173 → Sign in → Account modal → "Connect browser extension"
#    NOTE: The frontend dev server MUST run on 127.0.0.1, not localhost.
#          Chrome rejects 'localhost' in externally_connectable match patterns.
#          Vite: VITE_HOST=127.0.0.1 or add { host: '127.0.0.1' } in vite.config.ts
```

---

## Scenario Results

| # | Scenario | Expected | Method | Result |
|---|----------|----------|--------|--------|
| 1 | Mode=Ask, single PDF (`invoice_october.pdf`) | Rename prompt appears | QA page Scenario 1 | **not verified** ¹ |
| 2 | User renames via prompt | `suggest` called with new name | QA page Scenario 1 → edit field → Confirm | **not verified** ¹ |
| 3 | User keeps original | `suggest` called with original name | QA page → Cancel | **not verified** ¹ |
| 4 | Timeout (90 s hard cap) | `suggest` called with fallback action result | Wait 90 s, no interaction | **not verified** ¹ |
| 5 | Mode=Auto, High confidence | Auto-renamed, no prompt | Options → Auto; QA Scenario 1 | **not verified** ¹ |
| 6 | Mode=Auto, Low/Medium confidence | Prompt still shown | Options → Auto; QA Scenario 2 | **not verified** ¹ |
| 7 | Mode=Off | Download unchanged | Options → Off; QA Scenario 1 | **not verified** ¹ |
| 8 | Already-standard filename | Idle state shows "already standard" ~60 s | QA page Scenario 4 | **not verified** ¹ |
| 9 | Executable file | Idle state shows "protected file type" ~60 s | QA page Scenario 5 | **not verified** ¹ |
| 10 | Excluded site | Idle state shows "excluded site" | Options → add this site → QA Scenario 1 | **not verified** ¹ |
| 11 | Extension-initiated download (`byExtensionId`) | No prompt; skip event logged | Extension triggers download internally | **not verified** ¹ |
| 12 | Incognito | No interception (or skip event if enabled) | Download in Incognito window | **not verified** ¹ |
| 13 | Batch: 5 files within 2 s, same domain | First prompt shows "Apply to all 5 files" button | QA page Scenario 9 | **not verified** ¹ |
| 14 | Popup closed mid-prompt (port-disconnect fallback) | Download completes ≥5 s after popup closes | QA Scenario 1 → close popup immediately | **not verified** ¹ |
| 15 | Pause while editing (Customize grid) | Timer paused; download not silently cancelled during 25 s | QA Scenario 1 → Customize → wait 25 s | **not verified** ¹ |
| 16 | Worker stopped mid-prompt | Stale pending cleared on startup; download completes | Kill/restart worker while prompt open | **not verified** ¹ |
| 17 | Website handoff (Connect extension) | Token verified; popup shows signed-in state | QA guide step 6 above | **not verified** ¹ |

¹ **Not verified** means the scenario was not exercised in a real Chrome browser during this automated run. All scenarios require a live Chrome instance with the unpacked extension loaded. The unit tests cover the underlying logic (57 tests pass); the QA page and guide make each scenario reproducible manually.

---

## Unit Test Summary (automated, observed)

```
PASS focus/extensionTokensDrift.test.ts          (17.5 s)  — 2 tests
PASS focus/extensionDetectContext.test.ts         (19.3 s)  — 28 tests
PASS focus/extensionParity.test.ts                (19.5 s)  — 22 tests
PASS focus/extensionDownloadHandler.test.ts       (21.8 s)  — 15 tests
PASS focus/extensionHandoffAndFrontend.test.ts    (19.8 s)  — 6 tests
PASS focus/extensionPart3SyncAndHardening.test.ts (20.4 s)  — 5 tests
PASS focus/extensionPopupAndOptionsUI.test.ts     (21.4 s)  — 7 tests

Test Suites: 7 passed, 7 total
Tests:       85 passed, 85 total
Time:        32.3 s
```

---

## Build Summary (automated, observed)

| Step | Status |
|------|--------|
| `npx tsc -p extension/tsconfig.json --noEmit` | ✅ 0 errors |
| `npm run extension:build` | Pending — see F run below |
| `cd frontend && npm run build` | Pending — see F run below |

---

## Known Limitations / Items Needing Real Chrome

- **E2 Playwright automation**: Playwright's bundled Chromium (v137) does not reliably load MV3 extensions via `--load-extension` in headless mode. Chrome for Testing 137+ ignores `--load-extension` in headless. Manual loading via `chrome://extensions → Load unpacked` is required.
- **Scenario 17 (website handoff)**: Requires the frontend dev server to run on `127.0.0.1` (not `localhost`) because Chrome rejects `localhost` in `externally_connectable` match patterns. The build script maps `localhost → 127.0.0.1` automatically for the manifest; the Vite dev server must also bind to `127.0.0.1`.
- **Incognito (Scenario 12)**: Extension is disabled in incognito by default. User must explicitly enable it in `chrome://extensions` to test the incognito-skip path.

---

## Backend Requirements (not implemented — changes needed)

| Requirement | Why needed | File to change |
|------------|-----------|----------------|
| `GET /api/v1/auth/extension/session` endpoint | Token verification after handoff | `src/auth/` |
| `VITE_EXTENSION_ID` env var | Shows "Connect browser extension" in account modal | `.env` / deploy config |
| CORS does not allow `chrome-extension://` origins | Expected — host_permissions handles this instead | `src/index.ts` (do not change) |
| Token revocation on sign-out | No server-side revocation today; sign-out clears local storage only | `src/auth/` |
