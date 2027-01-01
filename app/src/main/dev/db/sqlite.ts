// SQLite files.
import * as fs from "fs";
import { Worker } from "worker_threads";
import type { RawResult } from "./types";
import { MAX_ROWS, TIMEOUT_MS } from "./types";
import { WORKER_SOURCE } from "./sqlite-worker";

const HEADER = "SQLite format 3\0";

function isSqlite(file: string): boolean {
  let handle: number | null = null;
  try {
    handle = fs.openSync(file, "r");
    const head = Buffer.alloc(HEADER.length);
    fs.readSync(handle, head, 0, HEADER.length, 0);
    return head.toString("latin1") === HEADER;
  } catch {
    return false;
  } finally {
    if (handle !== null) fs.closeSync(handle);
  }
}

function query(file: string, sql: string, allowChanges: boolean, params: string[] = []): Promise<RawResult> {
  if (!fs.existsSync(file)) return Promise.reject(new Error("the database file no longer exists"));
  return new Promise((resolve, reject) => {
    const worker = new Worker(WORKER_SOURCE, {
      eval: true,
      workerData: { file, sql, params, readOnly: !allowChanges, maxRows: MAX_ROWS },
    });
    const timer = setTimeout(() => {
      reject(new Error(`the query took longer than ${TIMEOUT_MS / 1000} seconds and was stopped`));
      void worker.terminate();
    }, TIMEOUT_MS);
    worker.once("message", (message) => {
      clearTimeout(timer);
      if (message.error) reject(new Error(message.error));
      else resolve(message);
    });
    worker.once("error", (e) => {
      clearTimeout(timer);
      reject(e);
    });
  });
}

async function tables(file: string): Promise<DbTable[]> {
  const { rows } = await query(
    file,
    `SELECT m.name, c.name, c.type FROM sqlite_schema m JOIN pragma_table_info(m.name) c
     WHERE m.type IN ('table', 'view') AND m.name NOT LIKE 'sqlite_%' ORDER BY m.name, c.cid`,
    false
  );
  const found = new Map<string, DbTable>();
  for (const [table, column, type] of rows as string[][]) {
    if (!found.has(table)) found.set(table, { name: table, columns: [] });
    found.get(table)!.columns.push({ name: column, type });
  }
  return [...found.values()];
}

export { isSqlite, query, tables };
