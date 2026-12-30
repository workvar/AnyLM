// The app's SQLite database (userData/anylm.db), opened on first use.
// SQLite ships inside Electron's Node, so there is no native module to build.
import { app } from "electron";
import * as fs from "fs";
import * as path from "path";
import type { DatabaseSync } from "node:sqlite";
import { importJson } from "./import-json";
import { migrate } from "./schema";

let connection: DatabaseSync | null = null;

function open(): DatabaseSync {
  if (connection) return connection;
  const { DatabaseSync } = require("node:sqlite") as typeof import("node:sqlite");
  const dir = app.getPath("userData");
  fs.mkdirSync(dir, { recursive: true });
  const db = new DatabaseSync(path.join(dir, "anylm.db"));
  // WAL survives a crash mid-write; NORMAL sync is its safe, faster setting.
  db.exec("PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA foreign_keys = ON;");
  migrate(db);
  importJson(db, dir);
  connection = db;
  return db;
}

function newId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

function close(): void {
  connection?.close();
  connection = null;
}

export { open, newId, close };
