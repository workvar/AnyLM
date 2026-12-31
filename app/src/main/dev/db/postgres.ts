// PostgreSQL servers.
import { Client } from "pg";
import type { RawResult } from "./types";
import { MAX_ROWS, TIMEOUT_MS } from "./types";

const CONNECT_MS = 10_000;

/** Every value as the server wrote it, so numbers and dates are not altered. */
const AS_TEXT = { getTypeParser: () => (value: string) => value };

async function withClient<T>(url: string, allowChanges: boolean, work: (c: Client) => Promise<T>): Promise<T> {
  const client = new Client({
    connectionString: url,
    connectionTimeoutMillis: CONNECT_MS,
    statement_timeout: TIMEOUT_MS,
    options: allowChanges ? undefined : "-c default_transaction_read_only=on",
  });
  // A connection lost between queries is reported by the query itself.
  client.on("error", () => {});
  try {
    await client.connect();
    return await work(client);
  } finally {
    await client.end().catch(() => {});
  }
}

/** Ask the server for no more rows than are shown. */
function limited(sql: string, allowChanges: boolean): string {
  if (allowChanges || !/^\s*(select|with|table|values)\b/i.test(sql)) return sql;
  return `SELECT * FROM (${sql.replace(/[\s;]+$/, "")}\n) AS viewer LIMIT ${MAX_ROWS + 1}`;
}

function query(url: string, sql: string, allowChanges: boolean): Promise<RawResult> {
  return withClient(url, allowChanges, async (client) => {
    // The extended protocol accepts a single statement, so a query cannot
    // switch read-only mode off and then write.
    const result = await client.query({
      text: limited(sql, allowChanges),
      rowMode: "array",
      types: AS_TEXT as any,
      queryMode: "extended",
    } as any);
    const columns = result.fields.map((f) => f.name);
    return {
      columns,
      rows: (result.rows as any[]).slice(0, MAX_ROWS + 1),
      changes: columns.length ? null : (result.rowCount ?? 0),
    };
  });
}

async function tables(url: string): Promise<DbTable[]> {
  return withClient(url, false, async (client) => {
    const { rows } = await client.query(
      `SELECT table_schema AS schema, table_name AS name, column_name AS column, data_type AS type
       FROM information_schema.columns
       WHERE table_schema NOT IN ('pg_catalog', 'information_schema')
       ORDER BY table_schema, table_name, ordinal_position`
    );
    const found = new Map<string, DbTable>();
    for (const row of rows) {
      const name = row.schema === "public" ? row.name : `${row.schema}.${row.name}`;
      if (!found.has(name)) found.set(name, { name, columns: [] });
      found.get(name)!.columns.push({ name: row.column, type: row.type });
    }
    return [...found.values()];
  });
}

export { query, tables };
