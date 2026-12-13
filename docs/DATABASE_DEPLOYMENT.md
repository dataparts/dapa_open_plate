# OpenPlate Database Deployment Assessment

_Phase 4, Task 4.8 — Written: 2026-11-23_

---

## Decision: Retain SQLite

OpenPlate continues to use **SQLite** (via `better-sqlite3`) as its primary
database. No change to the database engine is required at this stage.

---

## 1. Current Architecture

| Aspect | Detail |
|---|---|
| Engine | SQLite 3 via `better-sqlite3` |
| File location | `openplate.db` (configurable via `DB_PATH` env var) |
| Schema | `plates`, `users`, `sessions`, `history_records`, `user_settings` |
| Migrations | Additive `CREATE TABLE IF NOT EXISTS` / `CREATE INDEX IF NOT EXISTS` — safe on every startup |
| Concurrency | Single Node.js process; WAL mode enabled for read concurrency |
| Transactions | Used for all multi-step writes (sync, cascade delete) |
| Foreign keys | `PRAGMA foreign_keys = ON` with `ON DELETE CASCADE` |

---

## 2. Why SQLite Is Correct Now

SQLite is the right choice for OpenPlate's current deployment profile:

1. **Single-server deployment.** The API runs as a single Node.js process.
   SQLite handles concurrent reads efficiently in WAL mode and serialises writes
   without deadlock risk.

2. **No infrastructure dependency.** There is no separate database server to
   provision, secure, patch, or restart. The database is an embedded file.

3. **Transactional integrity.** `better-sqlite3` provides synchronous,
   ACID-compliant transactions — identical guarantees to PostgreSQL for a
   single-process workload.

4. **Zero-cost operation.** No managed database fees, connection pooling
   overhead, or network latency between application and database.

5. **Straightforward backup.** The database is a single file that can be backed
   up with any file-copy tool or volume snapshot.

---

## 3. When to Reconsider (PostgreSQL Migration Criteria)

Migrate to PostgreSQL if **any** of the following become true:

| Trigger | Rationale |
|---|---|
| Multiple concurrent API server instances (horizontal scaling) | SQLite does not support concurrent writers from separate processes or hosts |
| Managed cloud hosting that does not provide persistent local disk (e.g., serverless containers with ephemeral filesystems) | SQLite requires a stable, writable filesystem path |
| Sustained write throughput exceeding ~1 000 writes/second | SQLite serialises writes; high-write workloads benefit from PostgreSQL's MVCC |
| Requirement for database-level replication, point-in-time recovery, or read replicas | These are native PostgreSQL features |
| Regulatory or hosting requirement for a managed relational database | Some compliance frameworks require a certified database engine |

A rough rule of thumb: **fewer than 10 000 daily active users on a single server** — SQLite is fine.

---

## 4. Migration Path (If Needed)

The existing schema is fully relational and straightforward to migrate:

1. **Schema translation**: All five tables (`plates`, `users`, `sessions`,
   `history_records`, `user_settings`) map directly to PostgreSQL. The only
   SQLite-specific syntax is `INTEGER PRIMARY KEY` (use `SERIAL` or `BIGSERIAL`
   in PostgreSQL) and `PRAGMA`s (remove them).

2. **Driver swap**: Replace `better-sqlite3` with `pg` or `postgres`. The
   existing synchronous `better-sqlite3` API calls would need to be converted
   to `async`/`await`; the query logic is otherwise identical.

3. **Data migration**: Export SQLite data to SQL dump (`sqlite3 openplate.db
   .dump`), adapt INSERT statements if needed, and import into PostgreSQL.

4. **Test suite**: The existing Jest test suite uses supertest against the live
   app. It would validate the migrated implementation without changes to test
   logic, only to the database driver and connection setup.

Estimated migration effort: **2–4 engineering days** for a straightforward
single-server codebase of this size.

---

## 5. No Action Required

No database changes are needed to complete Phase 4. SQLite remains the correct
choice. This document will be updated if the deployment profile changes.
