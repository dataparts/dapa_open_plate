# OpenPlate Project Checkpoint & Phase Tracker

## Status Summary

| Phase | Description | Status | Notes |
| :--- | :--- | :--- | :--- |
| **Phase 1** | API & Core Naming Engine | **PASSED** | Core deterministic standard, REST API, Swagger docs. |
| **Phase 2** | Web Application & UI | **PASSED** | Single light theme (owner-approved design change), generation, decoder, validator. |
| **Phase 3** | Browser Extension | **PENDING USER RETEST** | Tasks 3.1–3.11 complete and all automated tests pass. Live browser verification on Chrome remains PENDING user retest confirmation following the Task 3.7 confirmation filename mismatch fix. Exit gate held open until user confirms live retest. |
| **Phase 4** | Accounts & History Sync | **PASSED** | All 4 batches complete. Security preflight passed. Tasks 4.1–4.8 all verified. |

---

## Phase 3 Status Details
- **Automated Verification:** 11 Jest test suites (`focus/extension*`), 100 tests passing.
- **Task 3.7 Confirmation Fix:** Popup now queries active pending download confirmation from service worker and displays the actual intercepted download filename. Auto-expires stale confirmations older than 10 minutes.
- **Live Browser Retest Status:** **PENDING USER RETEST**. Intentionally kept as pending until the user verifies live behavior in Chrome/Edge.

---

## Phase 4 — All Tasks

| Task | Component | Status | Criteria & Evidence |
| :--- | :--- | :--- | :--- |
| **4.1** | **Authentication** | **PASSED** | • Account creation (`POST /api/v1/auth/register`) with scrypt password hashing and 16-byte random salt.<br>• Account login (`POST /api/v1/auth/login`) with `crypto.timingSafeEqual` comparison.<br>• Google sign-in (`POST /api/v1/auth/google`) with cryptographic token verification.<br>• Secure session token generation (256-bit entropy `op_sess_...`) and 7-day expiry.<br>• Session revocation (`POST /api/v1/auth/logout`) and profile/settings endpoints.<br>• Tested via `focus/auth.test.ts` (10 tests passing). |
| **4.2** | **Database** | **PASSED** | • SQLite schema safely expanded with `users`, `sessions`, `history_records`, `user_settings`.<br>• Safe migrations preserving existing `plates` table and records.<br>• Cascading foreign keys (`ON DELETE CASCADE`) and index optimization.<br>• Tested via `focus/databasePhase4.test.ts` (9 tests passing). |
| **4.3** | **History API** | **PASSED** | • Authenticated endpoints: `POST /api/v1/history`, `GET /api/v1/history`, `DELETE /api/v1/history/:id`.<br>• Scoped strictly to `req.user.id` from verified session — body-supplied `userId` is ignored.<br>• Pagination and search support. Cross-user isolation verified.<br>• Tested via `focus/historyApi.test.ts` (8 tests passing). |
| **4.4** | **Extension Authentication** | **PASSED** | • Dedicated endpoints: `POST /api/v1/auth/extension/login`, `POST /api/v1/auth/extension/logout`, `GET /api/v1/auth/extension/session`.<br>• Session tokens stored in `chrome.storage.local`. Zero embedded secrets verified.<br>• Signed-out offline usability invariant confirmed: extension works 100% offline without an account.<br>• Tested via `focus/extensionAuth.test.ts` (12 tests passing). |
| **Security Preflight** | **Google token / session hashing** | **PASSED** | • Session tokens stored in SQLite as SHA-256 hash only (never raw). Auto-migration for legacy plaintext sessions.<br>• Google ID tokens verified: cryptographic RSA-SHA256 signature against Google JWKS, issuer, audience, expiry, subject, email_verified.<br>• Production mock-token guard: `mock_google_*` tokens rejected when `NODE_ENV === "production"`.<br>• Tested via `focus/authSecurity.test.ts` (9 tests passing). |
| **4.5** | **History Sync** | **PASSED** | • Opt-in (`syncEnabled: false` default), never automatic.<br>• `POST /api/v1/history/sync` — bidirectional; server returns records client doesn't have.<br>• Deduplication by `(user_id, raw_name, standardized_name)` — sending same records twice inserts only one.<br>• Domain field sanitised — full URLs stripped to hostname only; full URLs never stored.<br>• Cross-user isolation: User A's sync returns only User A's records.<br>• Auth-gated: 401 without a valid session.<br>• `syncEnabled` and `lastSyncTimestamp` added to extension `ExtensionSettings` and storage service.<br>• `HistorySyncService` client in `extension/src/sync/historySync.ts` — local records preserved on network failure.<br>• Options UI: sync checkbox and "Sync Now" button wired.<br>• Tested via `focus/historySync.test.ts` (10 tests passing). |
| **4.6** | **Account Dashboard** | **PASSED** | • `GET /api/v1/history/export?format=json` — JSON export with `userId`, `exportedAt`, `records`.<br>• `GET /api/v1/history/export?format=csv` — CSV export with `Content-Disposition: attachment`.<br>• `DELETE /api/v1/history` — clears authenticated user's records only; other users' records untouched.<br>• `DELETE /api/v1/auth/account` — permanent cascade: user, sessions, history, settings all deleted.<br>• `GET /api/v1/auth/me` returns profile; `PATCH /api/v1/auth/settings` updates name/preferences.<br>• All endpoints return 401 without a valid session token.<br>• Tested via `focus/accountDashboard.test.ts` (21 tests passing). |
| **4.7** | **Privacy & Security** | **PASSED** | • Cross-user isolation enforced at every query level (`WHERE user_id = req.user.id`).<br>• History and account deletion cascade confirmed (see 4.6 tests).<br>• Per-user rate limiter: `src/userRateLimiter.ts` — 60 req/min per authenticated user (configurable via `OPENPLATE_USER_RATE_LIMIT_MAX`). Keys on `user:${id}`; unauthenticated requests skip per-user limit and use existing IP-based limiter. `optionalAuth` middleware preloads `req.user` before limiter runs.<br>• Privacy policy at `docs/PRIVACY_POLICY.md` — documents: no full URL storage, opt-in sync only, hashed passwords/sessions, Google token verification, account deletion cascade, extension local storage, permissions justification.<br>• Tested via `focus/rateLimiting.test.ts` (4 tests passing). |
| **4.8** | **Database Deployment** | **PASSED** | • SQLite retained: single-server Node.js, embedded, transactional, zero infrastructure dependency.<br>• PostgreSQL evaluation criteria documented (horizontal scaling, ephemeral filesystem, >10K DAU, managed hosting).<br>• Migration path documented (schema is relational; `better-sqlite3` → `pg` swap, estimated 2–4 engineering days).<br>• Assessment at `docs/DATABASE_DEPLOYMENT.md`. |

---

## Phase 4 Exit Gate

| Criterion | Status |
| :--- | :--- |
| All 4.1–4.8 tasks implemented and tested | ✅ PASS |
| Security preflight (token hashing, Google sig verification, production guard) | ✅ PASS |
| Full repository test suite | ✅ PASS — **31 suites, 401 tests** |
| Backend TypeScript build (`npm run build`) | ✅ PASS — exit 0 |
| Extension build (`npm run extension:build`) | ✅ PASS — exit 0 |
| Signed-out offline naming unaffected | ✅ PASS |
| No client-supplied userId trusted | ✅ PASS |
| No full URLs or file content synced | ✅ PASS |
| Google live sign-in credentials configured | ⚠️ PENDING — owner must set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in `.env` (documented in `.env.example`) |
| Phase 3 live browser retest | ⚠️ PENDING USER RETEST |

---

## Owner Configuration Requirements

Before production deployment, the owner must set in `.env`:

```env
GOOGLE_CLIENT_ID=<your-google-client-id>
GOOGLE_CLIENT_SECRET=<your-google-client-secret>
JWT_SECRET=<random-256-bit-secret>
SESSION_SECRET=<random-256-bit-secret>
```

See `.env.example` for all documented placeholders.
