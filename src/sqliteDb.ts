import Database from "better-sqlite3";
import crypto from "node:crypto";
import { PlateRecord } from "./plateService";

// Tests must never fall back to the production database path.
const isTest = process.env.NODE_ENV === "test";

const dbPath = isTest
  ? ":memory:"
  : process.env.DB_PATH || "openplate.db";

export const db = new Database(dbPath);

// Enable foreign keys
db.pragma("foreign_keys = ON");

/**
 * Initialize all tables using safe migrations (CREATE TABLE IF NOT EXISTS).
 * Preserves the existing `plates` table and adds Phase 4 structures.
 */
db.exec(`
CREATE TABLE IF NOT EXISTS plates (
    id TEXT PRIMARY KEY,
    raw_name TEXT NOT NULL,
    generated_name TEXT NOT NULL,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT,
    name TEXT,
    auth_provider TEXT NOT NULL DEFAULT 'local',
    google_id TEXT UNIQUE,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    token TEXT UNIQUE NOT NULL,
    client_type TEXT NOT NULL DEFAULT 'web',
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL,
    last_used_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_sessions_token ON sessions (token);
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions (user_id);

CREATE TABLE IF NOT EXISTS history_records (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    raw_name TEXT NOT NULL,
    standardized_name TEXT NOT NULL,
    domain TEXT,
    mode TEXT,
    is_canonical INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_history_user_id ON history_records (user_id);
CREATE INDEX IF NOT EXISTS idx_history_created_at ON history_records (created_at);

CREATE TABLE IF NOT EXISTS user_settings (
    user_id TEXT PRIMARY KEY,
    preferences TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS email_otp_challenges (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL,
    code_hash TEXT NOT NULL,
    verification_token_hash TEXT,
    attempts INTEGER NOT NULL DEFAULT 0,
    max_attempts INTEGER NOT NULL DEFAULT 5,
    expires_at TEXT NOT NULL,
    verified_at TEXT,
    consumed_at TEXT,
    created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_email_otp_email ON email_otp_challenges (email);
`);

// Repeatable additive migrations for databases created by earlier versions.
function ensureSqliteColumn(tableName: string, columnName: string, columnDefinition: string): void {
    const columns = db.prepare(`PRAGMA table_info(${tableName})`).all() as Array<{ name: string }>;
    if (!columns.some(column => column.name === columnName)) {
        db.exec(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${columnDefinition}`);
    }
}

ensureSqliteColumn("users", "password_hash", "TEXT");
ensureSqliteColumn("users", "name", "TEXT");
ensureSqliteColumn("users", "auth_provider", "TEXT NOT NULL DEFAULT 'local'");
ensureSqliteColumn("users", "google_id", "TEXT");
ensureSqliteColumn("sessions", "client_type", "TEXT NOT NULL DEFAULT 'web'");
ensureSqliteColumn("history_records", "domain", "TEXT");
ensureSqliteColumn("history_records", "mode", "TEXT");
ensureSqliteColumn("history_records", "is_canonical", "INTEGER NOT NULL DEFAULT 1");
ensureSqliteColumn("email_otp_challenges", "verification_token_hash", "TEXT");
ensureSqliteColumn("email_otp_challenges", "attempts", "INTEGER NOT NULL DEFAULT 0");
ensureSqliteColumn("email_otp_challenges", "max_attempts", "INTEGER NOT NULL DEFAULT 5");
ensureSqliteColumn("email_otp_challenges", "verified_at", "TEXT");
ensureSqliteColumn("email_otp_challenges", "consumed_at", "TEXT");

/* =========================================================================
   Existing Plate Storage (Preserved for 100% Backward Compatibility)
   ========================================================================= */

export interface StoredPlate {
    id: string;
    rawName: string;
    generatedName: string;
    createdAt: string;
}

export function savePlate(record: PlateRecord, rawName: string): void {
    const stmt = db.prepare(`
        INSERT INTO plates (
            id,
            raw_name,
            generated_name,
            created_at
        )
        VALUES (?, ?, ?, ?)
    `);

    stmt.run(
        record.id,
        rawName,
        record.generatedName,
        new Date().toISOString()
    );
}

export function getPlate(id: string): StoredPlate | undefined {
    const stmt = db.prepare(`
        SELECT
            id,
            raw_name,
            generated_name,
            created_at
        FROM plates
        WHERE id = ?
    `);

    const row = stmt.get(id) as any;

    if (!row) {
        return undefined;
    }

    return {
        id: row.id,
        rawName: row.raw_name,
        generatedName: row.generated_name,
        createdAt: row.created_at,
    };
}

export function clearPlates(): void {
    db.exec("DELETE FROM plates");
}

/* =========================================================================
   Phase 4 Database Entities & Functions (Tasks 4.1, 4.2, 4.3, 4.4)
   ========================================================================= */

export interface UserRecord {
    id: string;
    email: string;
    passwordHash: string | null;
    name: string | null;
    authProvider: string;
    googleId: string | null;
    createdAt: string;
    updatedAt: string;
}

export interface SessionRecord {
    id: string;
    userId: string;
    token: string;
    clientType: string;
    expiresAt: string;
    createdAt: string;
    lastUsedAt: string;
}

export interface HistoryRecord {
    id: string;
    userId: string;
    rawName: string;
    standardizedName: string;
    domain: string | null;
    mode: string | null;
    isCanonical: boolean;
    createdAt: string;
}

// Map SQLite row to UserRecord
function mapUserRow(row: any): UserRecord {
    return {
        id: row.id,
        email: row.email,
        passwordHash: row.password_hash,
        name: row.name,
        authProvider: row.auth_provider,
        googleId: row.google_id,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
    };
}

// Map SQLite row to SessionRecord
function mapSessionRow(row: any): SessionRecord {
    return {
        id: row.id,
        userId: row.user_id,
        token: row.token,
        clientType: row.client_type,
        expiresAt: row.expires_at,
        createdAt: row.created_at,
        lastUsedAt: row.last_used_at,
    };
}

// Map SQLite row to HistoryRecord
function mapHistoryRow(row: any): HistoryRecord {
    return {
        id: row.id,
        userId: row.user_id,
        rawName: row.raw_name,
        standardizedName: row.standardized_name,
        domain: row.domain,
        mode: row.mode,
        isCanonical: Boolean(row.is_canonical),
        createdAt: row.created_at,
    };
}

/* --- Users --- */

export function createUser(data: {
    id?: string;
    email: string;
    passwordHash?: string | null;
    name?: string | null;
    authProvider?: string;
    googleId?: string | null;
}): UserRecord {
    const id = data.id || crypto.randomUUID();
    const now = new Date().toISOString();
    const authProvider = data.authProvider || "local";

    const stmt = db.prepare(`
        INSERT INTO users (
            id, email, password_hash, name, auth_provider, google_id, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
        id,
        data.email.toLowerCase().trim(),
        data.passwordHash || null,
        data.name || null,
        authProvider,
        data.googleId || null,
        now,
        now
    );

    return findUserById(id)!;
}

export function findUserByEmail(email: string): UserRecord | undefined {
    const stmt = db.prepare(`SELECT * FROM users WHERE email = ?`);
    const row = stmt.get(email.toLowerCase().trim()) as any;
    return row ? mapUserRow(row) : undefined;
}

export function findUserById(id: string): UserRecord | undefined {
    const stmt = db.prepare(`SELECT * FROM users WHERE id = ?`);
    const row = stmt.get(id) as any;
    return row ? mapUserRow(row) : undefined;
}

export function findUserByGoogleId(googleId: string): UserRecord | undefined {
    const stmt = db.prepare(`SELECT * FROM users WHERE google_id = ?`);
    const row = stmt.get(googleId) as any;
    return row ? mapUserRow(row) : undefined;
}

export function updateUser(id: string, updates: { name?: string; passwordHash?: string; googleId?: string | null; authProvider?: string }): UserRecord | undefined {
    const now = new Date().toISOString();
    const fields: string[] = ["updated_at = ?"];
    const params: any[] = [now];

    if (updates.name !== undefined) {
        fields.push("name = ?");
        params.push(updates.name);
    }
    if (updates.passwordHash !== undefined) {
        fields.push("password_hash = ?");
        params.push(updates.passwordHash);
    }
    if (updates.googleId !== undefined) {
        fields.push("google_id = ?");
        params.push(updates.googleId);
    }
    if (updates.authProvider !== undefined) {
        fields.push("auth_provider = ?");
        params.push(updates.authProvider);
    }

    params.push(id);

    const stmt = db.prepare(`UPDATE users SET ${fields.join(", ")} WHERE id = ?`);
    stmt.run(...params);

    return findUserById(id);
}

/* --- Sessions --- */

/**
 * Computes a secure SHA-256 hash of a bearer session token.
 * Raw bearer tokens are never stored in SQLite to protect active sessions against database leaks.
 */
export function hashSessionToken(token: string): string {
    return crypto.createHash("sha256").update(token).digest("hex");
}

export function createSession(data: {
    id?: string;
    userId: string;
    token: string;
    clientType?: string;
    expiresAt: string;
}): SessionRecord {
    const id = data.id || crypto.randomUUID();
    const now = new Date().toISOString();
    const clientType = data.clientType || "web";
    const hashedToken = hashSessionToken(data.token);

    const stmt = db.prepare(`
        INSERT INTO sessions (
            id, user_id, token, client_type, expires_at, created_at, last_used_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(id, data.userId, hashedToken, clientType, data.expiresAt, now, now);

    return {
        id,
        userId: data.userId,
        token: data.token,
        clientType,
        expiresAt: data.expiresAt,
        createdAt: now,
        lastUsedAt: now,
    };
}

export function findSessionByToken(token: string): (SessionRecord & { user: UserRecord }) | undefined {
    const hashedToken = hashSessionToken(token);

    const stmt = db.prepare(`
        SELECT
            s.id AS s_id, s.user_id AS s_user_id, s.token AS s_token,
            s.client_type AS s_client_type, s.expires_at AS s_expires_at,
            s.created_at AS s_created_at, s.last_used_at AS s_last_used_at,
            u.id AS u_id, u.email AS u_email, u.password_hash AS u_password_hash,
            u.name AS u_name, u.auth_provider AS u_auth_provider,
            u.google_id AS u_google_id, u.created_at AS u_created_at,
            u.updated_at AS u_updated_at
        FROM sessions s
        JOIN users u ON s.user_id = u.id
        WHERE s.token = ? OR s.token = ?
    `);

    const row = stmt.get(hashedToken, token) as any;
    if (!row) return undefined;

    // Backward compatibility auto-migration: if matched via legacy plaintext token, update row in-place
    if (row.s_token === token && row.s_token !== hashedToken) {
        db.prepare(`UPDATE sessions SET token = ? WHERE id = ?`).run(hashedToken, row.s_id);
    }

    return {
        id: row.s_id,
        userId: row.s_user_id,
        token: token, // preserve caller's token format in memory
        clientType: row.s_client_type,
        expiresAt: row.s_expires_at,
        createdAt: row.s_created_at,
        lastUsedAt: row.s_last_used_at,
        user: {
            id: row.u_id,
            email: row.u_email,
            passwordHash: row.u_password_hash,
            name: row.u_name,
            authProvider: row.u_auth_provider,
            googleId: row.u_google_id,
            createdAt: row.u_created_at,
            updatedAt: row.u_updated_at,
        },
    };
}

export function touchSession(token: string): void {
    const now = new Date().toISOString();
    const hashedToken = hashSessionToken(token);
    const stmt = db.prepare(`UPDATE sessions SET last_used_at = ? WHERE token = ? OR token = ?`);
    stmt.run(now, hashedToken, token);
}

export function deleteSessionByToken(token: string): boolean {
    const hashedToken = hashSessionToken(token);
    const stmt = db.prepare(`DELETE FROM sessions WHERE token = ? OR token = ?`);
    const info = stmt.run(hashedToken, token);
    return info.changes > 0;
}

export function deleteExpiredSessions(): number {
    const now = new Date().toISOString();
    const stmt = db.prepare(`DELETE FROM sessions WHERE expires_at <= ?`);
    const info = stmt.run(now);
    return info.changes;
}

export function deleteUserSessions(userId: string): number {
    const stmt = db.prepare(`DELETE FROM sessions WHERE user_id = ?`);
    const info = stmt.run(userId);
    return info.changes;
}

/* --- History Records --- */

export function createHistoryRecord(data: {
    id?: string;
    userId: string;
    rawName: string;
    standardizedName: string;
    domain?: string | null;
    mode?: string | null;
    isCanonical?: boolean;
}): HistoryRecord {
    const id = data.id || crypto.randomUUID();
    const now = new Date().toISOString();
    const isCanonical = data.isCanonical === undefined ? 1 : data.isCanonical ? 1 : 0;

    const stmt = db.prepare(`
        INSERT INTO history_records (
            id, user_id, raw_name, standardized_name, domain, mode, is_canonical, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
        id,
        data.userId,
        data.rawName,
        data.standardizedName,
        data.domain || null,
        data.mode || null,
        isCanonical,
        now
    );

    return {
        id,
        userId: data.userId,
        rawName: data.rawName,
        standardizedName: data.standardizedName,
        domain: data.domain || null,
        mode: data.mode || null,
        isCanonical: Boolean(isCanonical),
        createdAt: now,
    };
}

export function getHistoryRecordsByUserId(
    userId: string,
    options?: { page?: number; limit?: number; search?: string }
): { records: HistoryRecord[]; totalRecords: number; page: number; limit: number; totalPages: number } {
    const page = Math.max(1, options?.page || 1);
    const limit = Math.min(100, Math.max(1, options?.limit || 20));
    const offset = (page - 1) * limit;
    const search = options?.search ? `%${options.search.toLowerCase().trim()}%` : null;

    let countQuery = `SELECT COUNT(*) AS total FROM history_records WHERE user_id = ?`;
    let selectQuery = `SELECT * FROM history_records WHERE user_id = ?`;
    const params: any[] = [userId];

    if (search) {
        const searchClause = ` AND (LOWER(raw_name) LIKE ? OR LOWER(standardized_name) LIKE ? OR LOWER(domain) LIKE ?)`;
        countQuery += searchClause;
        selectQuery += searchClause;
        params.push(search, search, search);
    }

    const countStmt = db.prepare(countQuery);
    const countRow = countStmt.get(...params) as any;
    const totalRecords = countRow ? countRow.total : 0;
    const totalPages = Math.ceil(totalRecords / limit) || 1;

    selectQuery += ` ORDER BY created_at DESC LIMIT ? OFFSET ?`;
    const selectStmt = db.prepare(selectQuery);
    const rows = selectStmt.all(...params, limit, offset) as any[];

    return {
        records: rows.map(mapHistoryRow),
        totalRecords,
        page,
        limit,
        totalPages,
    };
}

export function getHistoryRecordById(id: string, userId: string): HistoryRecord | undefined {
    const stmt = db.prepare(`SELECT * FROM history_records WHERE id = ? AND user_id = ?`);
    const row = stmt.get(id, userId) as any;
    return row ? mapHistoryRow(row) : undefined;
}

export function deleteHistoryRecordById(id: string, userId: string): boolean {
    const stmt = db.prepare(`DELETE FROM history_records WHERE id = ? AND user_id = ?`);
    const info = stmt.run(id, userId);
    return info.changes > 0;
}

export function deleteAllHistoryByUserId(userId: string): number {
    const stmt = db.prepare(`DELETE FROM history_records WHERE user_id = ?`);
    const info = stmt.run(userId);
    return info.changes;
}

export function deleteUserById(userId: string): boolean {
    const stmt = db.prepare(`DELETE FROM users WHERE id = ?`);
    const info = stmt.run(userId);
    return info.changes > 0;
}

export function syncHistoryRecords(
    userId: string,
    clientRecords: Array<{
        id?: string;
        rawName: string;
        standardizedName: string;
        domain?: string | null;
        mode?: string | null;
        isCanonical?: boolean;
        createdAt?: string;
    }>,
    lastSyncTimestamp?: string
): { serverRecords: HistoryRecord[]; syncedAt: string } {
    const syncedAt = new Date().toISOString();

    const insertTx = db.transaction(() => {
        const findById = db.prepare(`
            SELECT id, user_id FROM history_records WHERE id = ?
        `);

        const insertStmt = db.prepare(`
            INSERT INTO history_records (
                id, user_id, raw_name, standardized_name, domain, mode, is_canonical, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `);

        for (const rec of clientRecords) {
            let recordId = rec.id && rec.id.trim() ? rec.id.trim() : crypto.randomUUID();
            const createdAt = rec.createdAt || new Date().toISOString();
            const isCanonical = rec.isCanonical === undefined ? 1 : rec.isCanonical ? 1 : 0;

            if (rec.id && rec.id.trim()) {
                const existing = findById.get(recordId) as { id: string; user_id: string } | undefined;
                if (existing) {
                    if (existing.user_id === userId) {
                        // Idempotent retry: this exact record ID is already stored for this user
                        continue;
                    } else {
                        // Cross-user isolation: record ID exists under another user.
                        // Assign a new ID to avoid collision or ID hijacking.
                        recordId = crypto.randomUUID();
                    }
                }
            }

            insertStmt.run(
                recordId,
                userId,
                rec.rawName,
                rec.standardizedName,
                rec.domain || null,
                rec.mode || null,
                isCanonical,
                createdAt
            );
        }
    });

    insertTx();

    // Query records to return to client
    let query = `SELECT * FROM history_records WHERE user_id = ?`;
    const params: any[] = [userId];

    if (lastSyncTimestamp) {
        query += ` AND created_at > ?`;
        params.push(lastSyncTimestamp);
    }

    query += ` ORDER BY created_at DESC LIMIT 200`;
    const rows = db.prepare(query).all(...params) as any[];

    return {
        serverRecords: rows.map(mapHistoryRow),
        syncedAt,
    };
}

/* --- User Settings --- */

export function getUserSettings(userId: string): Record<string, any> | undefined {
    const stmt = db.prepare(`SELECT preferences FROM user_settings WHERE user_id = ?`);
    const row = stmt.get(userId) as any;
    if (!row) return undefined;
    try {
        return JSON.parse(row.preferences);
    } catch {
        return {};
    }
}

export function saveUserSettings(userId: string, preferences: Record<string, any>): Record<string, any> {
    const now = new Date().toISOString();
    const prefsJson = JSON.stringify(preferences);

    const stmt = db.prepare(`
        INSERT INTO user_settings (user_id, preferences, updated_at)
        VALUES (?, ?, ?)
        ON CONFLICT(user_id) DO UPDATE SET
            preferences = excluded.preferences,
            updated_at = excluded.updated_at
    `);

    stmt.run(userId, prefsJson, now);
    return preferences;
}

/* --- Email OTP Challenges --- */

export interface EmailOtpChallengeRecord {
    id: string;
    email: string;
    codeHash: string;
    verificationTokenHash: string | null;
    attempts: number;
    maxAttempts: number;
    expiresAt: string;
    verifiedAt: string | null;
    consumedAt: string | null;
    createdAt: string;
}

function mapOtpRow(row: any): EmailOtpChallengeRecord {
    return {
        id: row.id,
        email: row.email,
        codeHash: row.code_hash,
        verificationTokenHash: row.verification_token_hash,
        attempts: row.attempts,
        maxAttempts: row.max_attempts,
        expiresAt: row.expires_at,
        verifiedAt: row.verified_at,
        consumedAt: row.consumed_at,
        createdAt: row.created_at,
    };
}

export function createEmailOtpChallenge(input: {
    email: string;
    codeHash: string;
    maxAttempts?: number;
    expiresAt: string;
}): EmailOtpChallengeRecord {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const maxAttempts = input.maxAttempts ?? 5;
    db.prepare(`
        INSERT INTO email_otp_challenges (id, email, code_hash, attempts, max_attempts, expires_at, created_at)
        VALUES (?, ?, ?, 0, ?, ?, ?)
    `).run(id, input.email.toLowerCase(), input.codeHash, maxAttempts, input.expiresAt, now);

    return mapOtpRow(db.prepare(`SELECT * FROM email_otp_challenges WHERE id = ?`).get(id));
}

export function findLatestActiveOtpChallenge(email: string): EmailOtpChallengeRecord | undefined {
    const row = db.prepare(`
        SELECT * FROM email_otp_challenges
        WHERE email = ? AND consumed_at IS NULL
        ORDER BY created_at DESC, rowid DESC
        LIMIT 1
    `).get(email.toLowerCase());
    return row ? mapOtpRow(row) : undefined;
}

export function countRecentOtpChallenges(email: string, sinceIso: string): number {
    const row = db.prepare(`
        SELECT COUNT(*) as cnt FROM email_otp_challenges
        WHERE email = ? AND created_at >= ?
    `).get(email.toLowerCase(), sinceIso) as any;
    return row ? row.cnt : 0;
}

export function invalidateActiveOtpChallenges(email: string): void {
    const now = new Date().toISOString();
    db.prepare(`
        UPDATE email_otp_challenges SET consumed_at = ?
        WHERE email = ? AND consumed_at IS NULL
    `).run(now, email.toLowerCase());
}

export function incrementOtpAttempts(id: string, lockNow: boolean): void {
    if (lockNow) {
        const now = new Date().toISOString();
        db.prepare(`
            UPDATE email_otp_challenges
            SET attempts = attempts + 1, consumed_at = ?
            WHERE id = ?
        `).run(now, id);
    } else {
        db.prepare(`
            UPDATE email_otp_challenges
            SET attempts = attempts + 1
            WHERE id = ?
        `).run(id);
    }
}

export function markOtpChallengeVerified(id: string, verificationTokenHash: string, expiresAt: string): void {
    const now = new Date().toISOString();
    db.prepare(`
        UPDATE email_otp_challenges
        SET verified_at = ?, verification_token_hash = ?, expires_at = ?
        WHERE id = ?
    `).run(now, verificationTokenHash, expiresAt, id);
}

export function consumeOtpChallenge(id: string): void {
    const now = new Date().toISOString();
    db.prepare(`UPDATE email_otp_challenges SET consumed_at = ? WHERE id = ?`).run(now, id);
}

/* --- Test Cleanup --- */

export function clearAuthAndHistory(): void {
    db.exec(`
        DELETE FROM email_otp_challenges;
        DELETE FROM sessions;
        DELETE FROM history_records;
        DELETE FROM user_settings;
        DELETE FROM users;
    `);
}
