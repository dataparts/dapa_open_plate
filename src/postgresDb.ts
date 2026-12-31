import { Pool } from "pg";
import crypto from "node:crypto";
import type { PlateRecord } from "./plateService";
import type {
  StoredPlate,
  UserRecord,
  SessionRecord,
  HistoryRecord,
  EmailOtpChallengeRecord,
} from "./sqliteDb";

export const db = null as unknown as never;

const postgresUrl = process.env.OPENPLATE_DATABASE_URL?.trim();
if (!postgresUrl) {
  throw new Error("PostgreSQL database configuration is missing: set OPENPLATE_DATABASE_URL.");
}

const pool = new Pool({
  connectionString: postgresUrl,
  ssl: process.env.OPENPLATE_DATABASE_SSL === "require" ? { rejectUnauthorized: true } : false,
  max: Number(process.env.OPENPLATE_DATABASE_POOL_MAX || "10"),
});

let initialized: Promise<void> | null = null;

export function initializeDatabase(): Promise<void> {
  if (!initialized) {
    initialized = pool.query(`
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
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        token TEXT UNIQUE NOT NULL,
        client_type TEXT NOT NULL DEFAULT 'web',
        expires_at TEXT NOT NULL,
        created_at TEXT NOT NULL,
        last_used_at TEXT NOT NULL
      );
    `).then(() => pool.query(`
      CREATE INDEX IF NOT EXISTS idx_sessions_token ON sessions(token);
      CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
      CREATE TABLE IF NOT EXISTS history_records (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        raw_name TEXT NOT NULL,
        standardized_name TEXT NOT NULL,
        domain TEXT,
        mode TEXT,
        is_canonical BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_history_user_id ON history_records(user_id);
      CREATE INDEX IF NOT EXISTS idx_history_created_at ON history_records(created_at);
      CREATE TABLE IF NOT EXISTS user_settings (
        user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        preferences TEXT NOT NULL,
        updated_at TEXT NOT NULL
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
      ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash TEXT;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS name TEXT;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS auth_provider TEXT NOT NULL DEFAULT 'local';
      ALTER TABLE users ADD COLUMN IF NOT EXISTS google_id TEXT UNIQUE;
      ALTER TABLE sessions ADD COLUMN IF NOT EXISTS client_type TEXT NOT NULL DEFAULT 'web';
      ALTER TABLE history_records ADD COLUMN IF NOT EXISTS domain TEXT;
      ALTER TABLE history_records ADD COLUMN IF NOT EXISTS mode TEXT;
      ALTER TABLE history_records ADD COLUMN IF NOT EXISTS is_canonical BOOLEAN NOT NULL DEFAULT TRUE;
      ALTER TABLE email_otp_challenges ADD COLUMN IF NOT EXISTS verification_token_hash TEXT;
      ALTER TABLE email_otp_challenges ADD COLUMN IF NOT EXISTS attempts INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE email_otp_challenges ADD COLUMN IF NOT EXISTS max_attempts INTEGER NOT NULL DEFAULT 5;
      ALTER TABLE email_otp_challenges ADD COLUMN IF NOT EXISTS verified_at TEXT;
      ALTER TABLE email_otp_challenges ADD COLUMN IF NOT EXISTS consumed_at TEXT;
    `)).then(() => undefined).catch((error) => {
      initialized = null;
      throw error;
    });
  }
  return initialized;
}

export async function closeDatabase(): Promise<void> { await pool.end(); }

function mapUser(row: any): UserRecord { return { id: row.id, email: row.email, passwordHash: row.password_hash, name: row.name, authProvider: row.auth_provider, googleId: row.google_id, createdAt: row.created_at, updatedAt: row.updated_at }; }
function mapSession(row: any): SessionRecord { return { id: row.id, userId: row.user_id, token: row.token, clientType: row.client_type, expiresAt: row.expires_at, createdAt: row.created_at, lastUsedAt: row.last_used_at }; }
function mapHistory(row: any): HistoryRecord { return { id: row.id, userId: row.user_id, rawName: row.raw_name, standardizedName: row.standardized_name, domain: row.domain, mode: row.mode, isCanonical: Boolean(row.is_canonical), createdAt: row.created_at }; }
function mapOtp(row: any): EmailOtpChallengeRecord { return { id: row.id, email: row.email, codeHash: row.code_hash, verificationTokenHash: row.verification_token_hash, attempts: row.attempts, maxAttempts: row.max_attempts, expiresAt: row.expires_at, verifiedAt: row.verified_at, consumedAt: row.consumed_at, createdAt: row.created_at }; }

export async function savePlate(record: PlateRecord, rawName: string): Promise<void> { await initializeDatabase(); await pool.query(`INSERT INTO plates (id, raw_name, generated_name, created_at) VALUES ($1,$2,$3,$4)`, [record.id, rawName, record.generatedName, new Date().toISOString()]); }
export async function getPlate(id: string): Promise<StoredPlate | undefined> { await initializeDatabase(); const r = await pool.query(`SELECT id,raw_name,generated_name,created_at FROM plates WHERE id=$1`, [id]); if (!r.rows[0]) return undefined; return { id:r.rows[0].id, rawName:r.rows[0].raw_name, generatedName:r.rows[0].generated_name, createdAt:r.rows[0].created_at }; }
export async function clearPlates(): Promise<void> { await initializeDatabase(); await pool.query(`DELETE FROM plates`); }

export async function createUser(data: { id?: string; email: string; passwordHash?: string | null; name?: string | null; authProvider?: string; googleId?: string | null }): Promise<UserRecord> { await initializeDatabase(); const id=data.id||crypto.randomUUID(); const now=new Date().toISOString(); await pool.query(`INSERT INTO users (id,email,password_hash,name,auth_provider,google_id,created_at,updated_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,[id,data.email.toLowerCase().trim(),data.passwordHash||null,data.name||null,data.authProvider||"local",data.googleId||null,now,now]); return (await findUserById(id))!; }
export async function findUserByEmail(email:string):Promise<UserRecord|undefined>{await initializeDatabase();const r=await pool.query(`SELECT * FROM users WHERE email=$1`,[email.toLowerCase().trim()]);return r.rows[0]?mapUser(r.rows[0]):undefined}
export async function findUserById(id:string):Promise<UserRecord|undefined>{await initializeDatabase();const r=await pool.query(`SELECT * FROM users WHERE id=$1`,[id]);return r.rows[0]?mapUser(r.rows[0]):undefined}
export async function findUserByGoogleId(googleId:string):Promise<UserRecord|undefined>{await initializeDatabase();const r=await pool.query(`SELECT * FROM users WHERE google_id=$1`,[googleId]);return r.rows[0]?mapUser(r.rows[0]):undefined}
export async function updateUser(id:string,updates:{name?:string;passwordHash?:string;googleId?:string|null;authProvider?:string}):Promise<UserRecord|undefined>{await initializeDatabase();const now=new Date().toISOString();const fields=["updated_at=$1"],params:any[]=[now];let n=2;if(updates.name!==undefined){fields.push(`name=$${n++}`);params.push(updates.name)}if(updates.passwordHash!==undefined){fields.push(`password_hash=$${n++}`);params.push(updates.passwordHash)}if(updates.googleId!==undefined){fields.push(`google_id=$${n++}`);params.push(updates.googleId)}if(updates.authProvider!==undefined){fields.push(`auth_provider=$${n++}`);params.push(updates.authProvider)}params.push(id);await pool.query(`UPDATE users SET ${fields.join(", ")} WHERE id=$${n}`,params);return findUserById(id)}

export async function hashSessionToken(token:string):Promise<string>{return crypto.createHash("sha256").update(token).digest("hex")}
export async function createSession(data:{id?:string;userId:string;token:string;clientType?:string;expiresAt:string}):Promise<SessionRecord>{await initializeDatabase();const id=data.id||crypto.randomUUID(),now=new Date().toISOString(),token=crypto.createHash("sha256").update(data.token).digest("hex");await pool.query(`INSERT INTO sessions (id,user_id,token,client_type,expires_at,created_at,last_used_at) VALUES ($1,$2,$3,$4,$5,$6,$7)`,[id,data.userId,token,data.clientType||"web",data.expiresAt,now,now]);return{id,userId:data.userId,token:data.token,clientType:data.clientType||"web",expiresAt:data.expiresAt,createdAt:now,lastUsedAt:now}}
export async function findSessionByToken(token:string):Promise<(SessionRecord&{user:UserRecord})|undefined>{await initializeDatabase();const hashed=crypto.createHash("sha256").update(token).digest("hex");const r=await pool.query(`SELECT s.id s_id,s.user_id s_user_id,s.token s_token,s.client_type s_client_type,s.expires_at s_expires_at,s.created_at s_created_at,s.last_used_at s_last_used_at,u.id u_id,u.email u_email,u.password_hash u_password_hash,u.name u_name,u.auth_provider u_auth_provider,u.google_id u_google_id,u.created_at u_created_at,u.updated_at u_updated_at FROM sessions s JOIN users u ON s.user_id=u.id WHERE s.token=$1 OR s.token=$2`,[hashed,token]);if(!r.rows[0])return undefined;const row=r.rows[0];if(row.s_token===token&&row.s_token!==hashed)await pool.query(`UPDATE sessions SET token=$1 WHERE id=$2`,[hashed,row.s_id]);return{id:row.s_id,userId:row.s_user_id,token,clientType:row.s_client_type,expiresAt:row.s_expires_at,createdAt:row.s_created_at,lastUsedAt:row.s_last_used_at,user:{id:row.u_id,email:row.u_email,passwordHash:row.u_password_hash,name:row.u_name,authProvider:row.u_auth_provider,googleId:row.u_google_id,createdAt:row.u_created_at,updatedAt:row.u_updated_at}}}
export async function touchSession(token:string):Promise<void>{await initializeDatabase();const hashed=crypto.createHash("sha256").update(token).digest("hex");await pool.query(`UPDATE sessions SET last_used_at=$1 WHERE token=$2 OR token=$3`,[new Date().toISOString(),hashed,token])}
export async function deleteSessionByToken(token:string):Promise<boolean>{await initializeDatabase();const hashed=crypto.createHash("sha256").update(token).digest("hex");const r=await pool.query(`DELETE FROM sessions WHERE token=$1 OR token=$2`,[hashed,token]);return(r.rowCount||0)>0}
export async function deleteExpiredSessions():Promise<number>{await initializeDatabase();const r=await pool.query(`DELETE FROM sessions WHERE expires_at<=$1`,[new Date().toISOString()]);return r.rowCount||0}
export async function deleteUserSessions(userId:string):Promise<number>{await initializeDatabase();const r=await pool.query(`DELETE FROM sessions WHERE user_id=$1`,[userId]);return r.rowCount||0}

export async function createHistoryRecord(data:{id?:string;userId:string;rawName:string;standardizedName:string;domain?:string|null;mode?:string|null;isCanonical?:boolean}):Promise<HistoryRecord>{await initializeDatabase();const id=data.id||crypto.randomUUID(),now=new Date().toISOString(),canonical=data.isCanonical===undefined?true:data.isCanonical;await pool.query(`INSERT INTO history_records (id,user_id,raw_name,standardized_name,domain,mode,is_canonical,created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,[id,data.userId,data.rawName,data.standardizedName,data.domain||null,data.mode||null,canonical,now]);return{id,userId:data.userId,rawName:data.rawName,standardizedName:data.standardizedName,domain:data.domain||null,mode:data.mode||null,isCanonical:canonical,createdAt:now}}
export async function getHistoryRecordsByUserId(userId:string,options?:{page?:number;limit?:number;search?:string}):Promise<{records:HistoryRecord[];totalRecords:number;page:number;limit:number;totalPages:number}>{await initializeDatabase();const page=Math.max(1,options?.page||1),limit=Math.min(100,Math.max(1,options?.limit||20)),offset=(page-1)*limit;const search=options?.search?`%${options.search.toLowerCase().trim()}%`:null;let cw=`SELECT COUNT(*) AS total FROM history_records WHERE user_id=$1`,sw=`SELECT * FROM history_records WHERE user_id=$1`,params:any[]=[userId];if(search){cw+=` AND (LOWER(raw_name) LIKE $2 OR LOWER(standardized_name) LIKE $3 OR LOWER(domain) LIKE $4)`;sw+=` AND (LOWER(raw_name) LIKE $2 OR LOWER(standardized_name) LIKE $3 OR LOWER(domain) LIKE $4)`;params.push(search,search,search)}const count=await pool.query(cw,params),total=Number(count.rows[0]?.total||0);sw+=` ORDER BY created_at DESC LIMIT $${params.length+1} OFFSET $${params.length+2}`;const rows=await pool.query(sw,[...params,limit,offset]);return{records:rows.rows.map(mapHistory),totalRecords:total,page,limit,totalPages:Math.ceil(total/limit)||1}}
export async function getHistoryRecordById(id:string,userId:string):Promise<HistoryRecord|undefined>{await initializeDatabase();const r=await pool.query(`SELECT * FROM history_records WHERE id=$1 AND user_id=$2`,[id,userId]);return r.rows[0]?mapHistory(r.rows[0]):undefined}
export async function deleteHistoryRecordById(id:string,userId:string):Promise<boolean>{await initializeDatabase();const r=await pool.query(`DELETE FROM history_records WHERE id=$1 AND user_id=$2`,[id,userId]);return(r.rowCount||0)>0}
export async function deleteAllHistoryByUserId(userId:string):Promise<number>{await initializeDatabase();const r=await pool.query(`DELETE FROM history_records WHERE user_id=$1`,[userId]);return r.rowCount||0}
export async function deleteUserById(userId:string):Promise<boolean>{await initializeDatabase();const r=await pool.query(`DELETE FROM users WHERE id=$1`,[userId]);return(r.rowCount||0)>0}

export async function syncHistoryRecords(userId:string,clientRecords:Array<{id?:string;rawName:string;standardizedName:string;domain?:string|null;mode?:string|null;isCanonical?:boolean;createdAt?:string}>,lastSyncTimestamp?:string):Promise<{serverRecords:HistoryRecord[];syncedAt:string}>{await initializeDatabase();const syncedAt=new Date().toISOString();const client=await pool.connect();try{await client.query("BEGIN");for(const rec of clientRecords){const recordId=rec.id?.trim()||crypto.randomUUID(),createdAt=rec.createdAt||new Date().toISOString(),canonical=rec.isCanonical===undefined?true:rec.isCanonical;if(rec.id?.trim()){const existing=await client.query(`SELECT id,user_id FROM history_records WHERE id=$1`,[recordId]);if(existing.rows[0]){if(existing.rows[0].user_id===userId)continue}}await client.query(`INSERT INTO history_records (id,user_id,raw_name,standardized_name,domain,mode,is_canonical,created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT(id) DO NOTHING`,[recordId,userId,rec.rawName,rec.standardizedName,rec.domain||null,rec.mode||null,canonical,createdAt])}await client.query("COMMIT")}catch(e){await client.query("ROLLBACK");throw e}finally{client.release()}let q=`SELECT * FROM history_records WHERE user_id=$1`,params:any[]=[userId];if(lastSyncTimestamp){q+=` AND created_at>$2`;params.push(lastSyncTimestamp)}q+=` ORDER BY created_at DESC LIMIT 200`;const r=await pool.query(q,params);return{serverRecords:r.rows.map(mapHistory),syncedAt}}

export async function getUserSettings(userId:string):Promise<Record<string,any>|undefined>{await initializeDatabase();const r=await pool.query(`SELECT preferences FROM user_settings WHERE user_id=$1`,[userId]);if(!r.rows[0])return undefined;try{return JSON.parse(r.rows[0].preferences)}catch{return{}}}
export async function saveUserSettings(userId:string,preferences:Record<string,any>):Promise<Record<string,any>>{await initializeDatabase();await pool.query(`INSERT INTO user_settings (user_id,preferences,updated_at) VALUES ($1,$2,$3) ON CONFLICT(user_id) DO UPDATE SET preferences=EXCLUDED.preferences,updated_at=EXCLUDED.updated_at`,[userId,JSON.stringify(preferences),new Date().toISOString()]);return preferences}

export async function createEmailOtpChallenge(input:{email:string;codeHash:string;maxAttempts?:number;expiresAt:string}):Promise<EmailOtpChallengeRecord>{await initializeDatabase();const id=crypto.randomUUID(),now=new Date().toISOString(),max=input.maxAttempts??5;await pool.query(`INSERT INTO email_otp_challenges (id,email,code_hash,attempts,max_attempts,expires_at,created_at) VALUES ($1,$2,$3,0,$4,$5,$6)`,[id,input.email.toLowerCase(),input.codeHash,max,input.expiresAt,now]);const r=await pool.query(`SELECT * FROM email_otp_challenges WHERE id=$1`,[id]);return mapOtp(r.rows[0])}
export async function findLatestActiveOtpChallenge(email:string):Promise<EmailOtpChallengeRecord|undefined>{await initializeDatabase();const r=await pool.query(`SELECT * FROM email_otp_challenges WHERE email=$1 AND consumed_at IS NULL ORDER BY created_at DESC LIMIT 1`,[email.toLowerCase()]);return r.rows[0]?mapOtp(r.rows[0]):undefined}
export async function countRecentOtpChallenges(email:string,sinceIso:string):Promise<number>{await initializeDatabase();const r=await pool.query(`SELECT COUNT(*) AS cnt FROM email_otp_challenges WHERE email=$1 AND created_at>= $2`,[email.toLowerCase(),sinceIso]);return Number(r.rows[0]?.cnt||0)}
export async function invalidateActiveOtpChallenges(email:string):Promise<void>{await initializeDatabase();await pool.query(`UPDATE email_otp_challenges SET consumed_at=$1 WHERE email=$2 AND consumed_at IS NULL`,[new Date().toISOString(),email.toLowerCase()])}
export async function incrementOtpAttempts(id:string,lockNow:boolean):Promise<void>{await initializeDatabase();if(lockNow){await pool.query(`UPDATE email_otp_challenges SET attempts=attempts+1,consumed_at=$1 WHERE id=$2`,[new Date().toISOString(),id])}else await pool.query(`UPDATE email_otp_challenges SET attempts=attempts+1 WHERE id=$1`,[id])}
export async function markOtpChallengeVerified(id:string,verificationTokenHash:string,expiresAt:string):Promise<void>{await initializeDatabase();await pool.query(`UPDATE email_otp_challenges SET verified_at=$1,verification_token_hash=$2,expires_at=$3 WHERE id=$4`,[new Date().toISOString(),verificationTokenHash,expiresAt,id])}
export async function consumeOtpChallenge(id:string):Promise<void>{await initializeDatabase();await pool.query(`UPDATE email_otp_challenges SET consumed_at=$1 WHERE id=$2`,[new Date().toISOString(),id])}
export async function clearAuthAndHistory():Promise<void>{await initializeDatabase();const client=await pool.connect();try{await client.query("BEGIN");await client.query("DELETE FROM email_otp_challenges");await client.query("DELETE FROM sessions");await client.query("DELETE FROM history_records");await client.query("DELETE FROM user_settings");await client.query("DELETE FROM users");await client.query("COMMIT")}catch(error){await client.query("ROLLBACK");throw error}finally{client.release()}}
