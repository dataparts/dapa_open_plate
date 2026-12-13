import type * as sqliteTypes from "./sqliteDb";
import { getDatabaseConfig } from "./databaseConfig";

const config = getDatabaseConfig();
const sqlite = config.type === "sqlite" ? require("./sqliteDb") as typeof sqliteTypes : null;
const postgres = config.type === "postgresql" ? require("./postgresDb") as typeof import("./postgresDb") : null;

export const databaseType = config.type;
export const db: any = sqlite ? sqlite.db : null;

export async function initializeDatabase(): Promise<void> {
  if (postgres) await postgres.initializeDatabase();
}

export async function closeDatabase(): Promise<void> {
  if (postgres) await postgres.closeDatabase();
}

export function savePlate(...args: Parameters<typeof sqliteTypes.savePlate>): ReturnType<typeof sqliteTypes.savePlate> { return postgres ? postgres.savePlate(...args) as never : sqlite!.savePlate(...args); }
export function getPlate(...args: Parameters<typeof sqliteTypes.getPlate>): ReturnType<typeof sqliteTypes.getPlate> { return postgres ? postgres.getPlate(...args) as never : sqlite!.getPlate(...args); }
export function clearPlates(...args: Parameters<typeof sqliteTypes.clearPlates>): ReturnType<typeof sqliteTypes.clearPlates> { return postgres ? postgres.clearPlates(...args) as never : sqlite!.clearPlates(...args); }

export function createUser(...args: Parameters<typeof sqliteTypes.createUser>): ReturnType<typeof sqliteTypes.createUser> { return postgres ? postgres.createUser(...args) as never : sqlite!.createUser(...args); }
export function findUserByEmail(...args: Parameters<typeof sqliteTypes.findUserByEmail>): ReturnType<typeof sqliteTypes.findUserByEmail> { return postgres ? postgres.findUserByEmail(...args) as never : sqlite!.findUserByEmail(...args); }
export function findUserById(...args: Parameters<typeof sqliteTypes.findUserById>): ReturnType<typeof sqliteTypes.findUserById> { return postgres ? postgres.findUserById(...args) as never : sqlite!.findUserById(...args); }
export function findUserByGoogleId(...args: Parameters<typeof sqliteTypes.findUserByGoogleId>): ReturnType<typeof sqliteTypes.findUserByGoogleId> { return postgres ? postgres.findUserByGoogleId(...args) as never : sqlite!.findUserByGoogleId(...args); }
export function updateUser(...args: Parameters<typeof sqliteTypes.updateUser>): ReturnType<typeof sqliteTypes.updateUser> { return postgres ? postgres.updateUser(...args) as never : sqlite!.updateUser(...args); }

export function hashSessionToken(...args: Parameters<typeof sqliteTypes.hashSessionToken>): string { return postgres ? cryptoHash(args[0]) as never : sqlite!.hashSessionToken(...args); }
function cryptoHash(token: string): Promise<string> { const crypto = require("node:crypto"); return Promise.resolve(crypto.createHash("sha256").update(token).digest("hex")); }
export function createSession(...args: Parameters<typeof sqliteTypes.createSession>): ReturnType<typeof sqliteTypes.createSession> { return postgres ? postgres.createSession(...args) as never : sqlite!.createSession(...args); }
export function findSessionByToken(...args: Parameters<typeof sqliteTypes.findSessionByToken>): ReturnType<typeof sqliteTypes.findSessionByToken> { return postgres ? postgres.findSessionByToken(...args) as never : sqlite!.findSessionByToken(...args); }
export function touchSession(...args: Parameters<typeof sqliteTypes.touchSession>): ReturnType<typeof sqliteTypes.touchSession> { return postgres ? postgres.touchSession(...args) as never : sqlite!.touchSession(...args); }
export function deleteSessionByToken(...args: Parameters<typeof sqliteTypes.deleteSessionByToken>): ReturnType<typeof sqliteTypes.deleteSessionByToken> { return postgres ? postgres.deleteSessionByToken(...args) as never : sqlite!.deleteSessionByToken(...args); }
export function deleteExpiredSessions(...args: Parameters<typeof sqliteTypes.deleteExpiredSessions>): ReturnType<typeof sqliteTypes.deleteExpiredSessions> { return postgres ? postgres.deleteExpiredSessions(...args) as never : sqlite!.deleteExpiredSessions(...args); }
export function deleteUserSessions(...args: Parameters<typeof sqliteTypes.deleteUserSessions>): ReturnType<typeof sqliteTypes.deleteUserSessions> { return postgres ? postgres.deleteUserSessions(...args) as never : sqlite!.deleteUserSessions(...args); }

export function createHistoryRecord(...args: Parameters<typeof sqliteTypes.createHistoryRecord>): ReturnType<typeof sqliteTypes.createHistoryRecord> { return postgres ? postgres.createHistoryRecord(...args) as never : sqlite!.createHistoryRecord(...args); }
export function getHistoryRecordsByUserId(...args: Parameters<typeof sqliteTypes.getHistoryRecordsByUserId>): ReturnType<typeof sqliteTypes.getHistoryRecordsByUserId> { return postgres ? postgres.getHistoryRecordsByUserId(...args) as never : sqlite!.getHistoryRecordsByUserId(...args); }
export function getHistoryRecordById(...args: Parameters<typeof sqliteTypes.getHistoryRecordById>): ReturnType<typeof sqliteTypes.getHistoryRecordById> { return postgres ? postgres.getHistoryRecordById(...args) as never : sqlite!.getHistoryRecordById(...args); }
export function deleteHistoryRecordById(...args: Parameters<typeof sqliteTypes.deleteHistoryRecordById>): ReturnType<typeof sqliteTypes.deleteHistoryRecordById> { return postgres ? postgres.deleteHistoryRecordById(...args) as never : sqlite!.deleteHistoryRecordById(...args); }
export function deleteAllHistoryByUserId(...args: Parameters<typeof sqliteTypes.deleteAllHistoryByUserId>): ReturnType<typeof sqliteTypes.deleteAllHistoryByUserId> { return postgres ? postgres.deleteAllHistoryByUserId(...args) as never : sqlite!.deleteAllHistoryByUserId(...args); }
export function deleteUserById(...args: Parameters<typeof sqliteTypes.deleteUserById>): ReturnType<typeof sqliteTypes.deleteUserById> { return postgres ? postgres.deleteUserById(...args) as never : sqlite!.deleteUserById(...args); }
export function syncHistoryRecords(...args: Parameters<typeof sqliteTypes.syncHistoryRecords>): ReturnType<typeof sqliteTypes.syncHistoryRecords> { return postgres ? postgres.syncHistoryRecords(...args) as never : sqlite!.syncHistoryRecords(...args); }

export function getUserSettings(...args: Parameters<typeof sqliteTypes.getUserSettings>): ReturnType<typeof sqliteTypes.getUserSettings> { return postgres ? postgres.getUserSettings(...args) as never : sqlite!.getUserSettings(...args); }
export function saveUserSettings(...args: Parameters<typeof sqliteTypes.saveUserSettings>): ReturnType<typeof sqliteTypes.saveUserSettings> { return postgres ? postgres.saveUserSettings(...args) as never : sqlite!.saveUserSettings(...args); }

export function createEmailOtpChallenge(...args: Parameters<typeof sqliteTypes.createEmailOtpChallenge>): ReturnType<typeof sqliteTypes.createEmailOtpChallenge> { return postgres ? postgres.createEmailOtpChallenge(...args) as never : sqlite!.createEmailOtpChallenge(...args); }
export function findLatestActiveOtpChallenge(...args: Parameters<typeof sqliteTypes.findLatestActiveOtpChallenge>): ReturnType<typeof sqliteTypes.findLatestActiveOtpChallenge> { return postgres ? postgres.findLatestActiveOtpChallenge(...args) as never : sqlite!.findLatestActiveOtpChallenge(...args); }
export function countRecentOtpChallenges(...args: Parameters<typeof sqliteTypes.countRecentOtpChallenges>): ReturnType<typeof sqliteTypes.countRecentOtpChallenges> { return postgres ? postgres.countRecentOtpChallenges(...args) as never : sqlite!.countRecentOtpChallenges(...args); }
export function invalidateActiveOtpChallenges(...args: Parameters<typeof sqliteTypes.invalidateActiveOtpChallenges>): ReturnType<typeof sqliteTypes.invalidateActiveOtpChallenges> { return postgres ? postgres.invalidateActiveOtpChallenges(...args) as never : sqlite!.invalidateActiveOtpChallenges(...args); }
export function incrementOtpAttempts(...args: Parameters<typeof sqliteTypes.incrementOtpAttempts>): ReturnType<typeof sqliteTypes.incrementOtpAttempts> { return postgres ? postgres.incrementOtpAttempts(...args) as never : sqlite!.incrementOtpAttempts(...args); }
export function markOtpChallengeVerified(...args: Parameters<typeof sqliteTypes.markOtpChallengeVerified>): ReturnType<typeof sqliteTypes.markOtpChallengeVerified> { return postgres ? postgres.markOtpChallengeVerified(...args) as never : sqlite!.markOtpChallengeVerified(...args); }
export function consumeOtpChallenge(...args: Parameters<typeof sqliteTypes.consumeOtpChallenge>): ReturnType<typeof sqliteTypes.consumeOtpChallenge> { return postgres ? postgres.consumeOtpChallenge(...args) as never : sqlite!.consumeOtpChallenge(...args); }
export function clearAuthAndHistory(...args: Parameters<typeof sqliteTypes.clearAuthAndHistory>): ReturnType<typeof sqliteTypes.clearAuthAndHistory> { return postgres ? postgres.clearAuthAndHistory(...args) as never : sqlite!.clearAuthAndHistory(...args); }

export type { StoredPlate, UserRecord, SessionRecord, HistoryRecord, EmailOtpChallengeRecord } from "./sqliteDb";
