// Code for the worker thread that runs SQLite queries. node:sqlite blocks its
// thread, so a slow query here cannot freeze the app and can be ended.
// Kept as text so it also loads from inside the packaged app archive.
const WORKER_SOURCE = `
const { parentPort, workerData } = require("node:worker_threads");
const { DatabaseSync } = require("node:sqlite");
const { file, sql, params, readOnly, maxRows } = workerData;
const text = (v) =>
  v === null ? null : v instanceof Uint8Array ? "(" + v.length + " bytes)" : String(v);
const db = new DatabaseSync(file, { readOnly });
try {
  const statement = db.prepare(sql);
  statement.setReadBigInts(true);
  // SQLite runs one statement and ignores the rest without saying so.
  const rest = sql.trim().slice(statement.sourceSQL.trim().length);
  if (/[^\\s;]/.test(rest.replace(/--[^\\n]*|\\/\\*[^]*?\\*\\//g, ""))) {
    throw new Error("run one statement at a time");
  }
  const columns = statement.columns().map((c) => c.name);
  if (!columns.length) {
    parentPort.postMessage({ columns, rows: [], changes: Number(statement.run(...params).changes) });
  } else {
    statement.setReturnArrays(true);
    const rows = [];
    for (const row of statement.iterate(...params)) {
      rows.push(row.map(text));
      if (rows.length > maxRows) break;
    }
    parentPort.postMessage({ columns, rows, changes: null });
  }
} catch (e) {
  parentPort.postMessage({ error: e.message });
} finally {
  db.close();
}
`;

export { WORKER_SOURCE };
