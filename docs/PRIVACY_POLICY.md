# OpenPlate Privacy Policy

_Last updated: 2026-11-23_

---

## 1. What OpenPlate Is

OpenPlate is a filename-standardisation tool. It offers:

- A **web application** for naming and decoding files via a browser.
- A **browser extension** (Chrome / Edge) that can suggest or apply standardised
  filenames to downloads.
- An optional **cloud-sync service** for authenticated users who choose to store
  naming history across devices.

Signed-out, offline use of the naming engine — both on the web app and in the
browser extension — does **not** create an account, transmit data to any server,
or store data outside the user's own device.

---

## 2. Data We Collect

### 2.1 Signed-out / Offline Use

When you use OpenPlate without signing in, **no data is sent to our servers**.

- The naming engine runs entirely within your browser.
- The browser extension stores its local history in `chrome.storage.local` on
  your device only. This data never leaves your device unless you explicitly
  enable cloud sync.

### 2.2 Account Registration

If you create an account, we collect:

| Field | Purpose |
|---|---|
| Email address | Account identification and login |
| Display name (optional) | Shown in the account dashboard |
| Password (hashed) | Authentication — stored as a scrypt hash with a unique random salt; the plaintext password is never stored |

We do **not** collect phone numbers, payment information, or any other personal
identifiers.

### 2.3 Session Tokens

When you sign in, OpenPlate creates a session token. This token:

- Is generated with 256-bit cryptographic entropy.
- Is stored on the server as a **SHA-256 hash only** — the raw bearer token is
  never persisted in the database.
- Expires automatically (default: 7 days). You can revoke it at any time by
  signing out.

### 2.4 Naming History (Optional Cloud Sync)

If you enable **cloud sync** (opt-in, disabled by default), OpenPlate stores
naming history records on the server. Each record contains:

| Field | Stored |
|---|---|
| Original (raw) filename | ✅ Yes — the filename string only |
| Standardised filename | ✅ Yes — the result string only |
| Domain (hostname) | ✅ Yes — hostname only (e.g. `ilovepdf.com`) |
| Naming mode | ✅ Yes — e.g. `SUGGEST`, `AUTO` |
| Timestamp | ✅ Yes |
| Full URL | ❌ No — never stored |
| File contents or bytes | ❌ No — never stored |
| File path on your device | ❌ No — never stored |

History records are scoped strictly to your user account. No other user, and no
OpenPlate service, can access your records.

### 2.5 Google Sign-In (OAuth 2.0)

If you sign in with Google, OpenPlate:

1. Receives a Google ID token from your browser.
2. Verifies the token's **cryptographic signature** against Google's published
   JWKS public keys.
3. Verifies the token's issuer, audience, expiry, and subject claims.
4. Verifies that the Google account's email address is marked as verified.
5. Creates or retrieves your OpenPlate account using the verified email address.

OpenPlate does **not** receive your Google password, does not request access to
your Google Drive, Gmail, or any other Google service, and does not store your
Google refresh token.

---

## 3. How We Use Your Data

We use the data described above **only** to:

- Authenticate you and maintain your session.
- Store and retrieve your naming history when cloud sync is enabled.
- Respond to your explicit account management actions (export, delete).

We do **not**:

- Sell your data to third parties.
- Use your filenames for advertising or analytics.
- Share your data with any party except as required by law.
- Train machine-learning models on your filenames.

---

## 4. Data Retention and Deletion

### 4.1 Session Tokens

Sessions expire automatically after 7 days (configurable). You can revoke a
session immediately by signing out.

### 4.2 History Records

You can:

- **Delete individual records** via the account dashboard.
- **Clear all history** (DELETE `/api/v1/history`) — removes every record for
  your account; records belonging to other users are unaffected.
- **Export your history** as JSON or CSV at any time.

### 4.3 Account Deletion

Deleting your account via the dashboard (DELETE `/api/v1/auth/account`):

- Permanently deletes your user record.
- Cascades to delete all sessions, history records, and preferences.
- Is irreversible — data is not retained after deletion.

---

## 5. Local Storage (Browser Extension)

The browser extension stores data locally using `chrome.storage.local`:

- Extension settings (naming mode, keyword rules, preferences).
- Local naming history (device-only unless you enable cloud sync).
- Authentication session token (if signed in).

None of this data is transmitted to any server unless you explicitly enable
cloud sync. Clearing extension data via `chrome.storage.local.clear()` removes
all locally stored extension data from your device.

---

## 6. Security

- **Passwords** are hashed with scrypt (N=16384, r=8, p=1) with a unique 16-byte
  random salt per account.
- **Session tokens** are stored server-side as SHA-256 hashes.
- **Google ID tokens** are verified cryptographically against Google's rotated
  public keys before any account action is taken.
- **History records** are always scoped to `req.user.id` derived from the
  verified server session — a client cannot supply a different user ID.
- All API endpoints require a valid bearer token for any authenticated action.
- TLS is required in production; the server does not accept plain HTTP
  connections in production mode.

---

## 7. No Unnecessary Permissions

The browser extension requests only the permissions required for its function:

| Permission | Reason |
|---|---|
| `downloads` | Monitor download filenames and apply standardised names |
| `storage` | Store settings and history locally |
| `activeTab` | Read the hostname of the page triggering a download (for context) |
| `scripting` | Inject the confirmation UI on download events |

The extension does **not** request access to cookies, browsing history, bookmarks,
or any permission beyond the above.

---

## 8. Changes to This Policy

If this policy changes materially, we will update the "Last updated" date at the
top of this document and note the change in the project changelog. Continued use
of OpenPlate after a policy update constitutes acceptance of the revised policy.

---

## 9. Contact

If you have questions about this policy or your data, please open an issue in the
project repository.
