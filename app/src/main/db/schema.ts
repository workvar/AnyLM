// Tables for projects, their threads, standalone chats, Dev tools records,
// and the model calls and load samples behind the usage dashboard.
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
  `
  CREATE TABLE project_items (
    seq        INTEGER PRIMARY KEY AUTOINCREMENT,
    id         TEXT NOT NULL,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    kind       TEXT NOT NULL,
    data       TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE (project_id, kind, id)
  );
  CREATE TABLE ai_edits (
    seq        INTEGER PRIMARY KEY AUTOINCREMENT,
    id         TEXT NOT NULL UNIQUE,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    path       TEXT NOT NULL,
    before     TEXT,
    after      TEXT NOT NULL,
    model      TEXT NOT NULL,
    prompt     TEXT NOT NULL,
    status     TEXT NOT NULL DEFAULT 'open',
    learned    INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );
  CREATE INDEX ai_edits_by_file ON ai_edits (project_id, path);
  `,
  `
  CREATE TABLE model_calls (
    seq               INTEGER PRIMARY KEY AUTOINCREMENT,
    at                INTEGER NOT NULL,
    project_id        TEXT,
    model             TEXT NOT NULL,
    kind              TEXT NOT NULL,
    source            TEXT NOT NULL,
    prompt_tokens     INTEGER NOT NULL DEFAULT 0,
    completion_tokens INTEGER NOT NULL DEFAULT 0,
    duration_ms       REAL,
    first_token_ms    REAL,
    load_ms           REAL,
    prompt_ms         REAL,
    eval_ms           REAL,
    ok                INTEGER NOT NULL DEFAULT 1,
    aborted           INTEGER NOT NULL DEFAULT 0,
    error             TEXT
  );
  CREATE INDEX model_calls_by_project ON model_calls (project_id, at);
  CREATE INDEX model_calls_by_time ON model_calls (at);
  CREATE TABLE model_load (
    seq        INTEGER PRIMARY KEY AUTOINCREMENT,
    at         INTEGER NOT NULL,
    models     TEXT NOT NULL,
    ram_bytes  INTEGER NOT NULL,
    vram_bytes INTEGER NOT NULL,
    cpu        REAL NOT NULL,
    mem_used   REAL NOT NULL
  );
  CREATE INDEX model_load_by_time ON model_load (at);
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
