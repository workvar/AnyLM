// Tables for projects, their threads, and standalone chats.
//
// Each row keeps its full record as JSON in `data`, plus the few columns that
// lists sort and filter on. Saving one message therefore rewrites one thread,
// not every project on the machine.
import type { DatabaseSync } from "node:sqlite";

/** One entry per schema version, applied in order. Never edit a shipped one. */
const MIGRATIONS: string[] = [
  `
  CREATE TABLE projects (
    seq  INTEGER PRIMARY KEY AUTOINCREMENT,
    id   TEXT NOT NULL UNIQUE,
    data TEXT NOT NULL
  );
  CREATE TABLE threads (
    seq        INTEGER PRIMARY KEY AUTOINCREMENT,
    id         TEXT NOT NULL,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    title      TEXT NOT NULL,
    folder_id  TEXT,
    archived   INTEGER NOT NULL DEFAULT 0,
    msg_count  INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL,
    data       TEXT NOT NULL,
    UNIQUE (project_id, id)
  );
  CREATE INDEX threads_by_time ON threads (updated_at);
  CREATE TABLE chats (
    seq        INTEGER PRIMARY KEY AUTOINCREMENT,
    id         TEXT NOT NULL UNIQUE,
    title      TEXT NOT NULL,
    model      TEXT NOT NULL,
    archived   INTEGER NOT NULL DEFAULT 0,
    msg_count  INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL,
    data       TEXT NOT NULL
  );
  CREATE INDEX chats_by_time ON chats (updated_at);
  CREATE TABLE imports (
    source      TEXT PRIMARY KEY,
    imported_at TEXT NOT NULL
  );
  `,
];

function migrate(db: DatabaseSync): void {
  const row = db.prepare("PRAGMA user_version").get() as { user_version: number };
  for (let version = row.user_version; version < MIGRATIONS.length; version++) {
    db.exec("BEGIN");
    try {
      db.exec(MIGRATIONS[version]);
      db.exec(`PRAGMA user_version = ${version + 1}`);
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
}

export { migrate };
