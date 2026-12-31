// Database viewer: SQLite files in the project, and PostgreSQL servers.
import * as path from "path";
import type { DevContext, DevHandlers } from "../types";
import { listFiles, resolveIn } from "../folder";
import { run } from "../run";
import * as items from "../items";
import { decrypt, encrypt } from "../secrets";
import * as postgres from "./postgres";
import * as sqlite from "./sqlite";
import { MAX_ROWS } from "./types";

const KIND = "db";
const MAX_CELL = 2000;
const FILE_ID = "file:";
const DB_FILE = /\.(db|sqlite3?|db3)$/i;

interface SavedConnection {
  name: string;
  type: "sqlite" | "postgres";
  /** Shown to the user; never holds a password. */
  target: string;
  /** Encrypted address for servers. */
  secret?: string;
}

function toConnection({ id, name, type, target }: items.Stored<SavedConnection>): DbConnection {
  return { id, name, type, target };
}

/** SQLite files in the project are listed without being added. */
async function connections({ project, root }: DevContext): Promise<DbConnection[]> {
  const saved = items.list<SavedConnection>(project.id, KIND).map(toConnection);
  const added = new Set(saved.map((c) => c.target));
  const found = (await listFiles(root))
    .concat(await ignoredDatabases(root))
    .filter((file, i, all) => DB_FILE.test(file) && all.indexOf(file) === i && !added.has(file))
    .filter((file) => sqlite.isSqlite(path.join(root, file)))
    .map((file): DbConnection => ({ id: FILE_ID + file, name: file, type: "sqlite", target: file }));
  return [...found, ...saved];
}

/** Database files are usually ignored by git, so look for those directly. */
async function ignoredDatabases(root: string): Promise<string[]> {
  const pattern = ["*.db", "*.sqlite", "*.sqlite3", "*.db3"];
  const args = ["ls-files", "-oi", "--exclude-standard", "-z", "--", ...pattern];
  const { code, stdout } = await run("git", args, root);
  if (code !== 0) return [];
  return stdout.split("\0").filter((file) => file && !file.includes("node_modules/"));
}

function withoutPassword(url: string): string {
  const parsed = new URL(url);
  if (parsed.password) parsed.password = "****";
  if (parsed.searchParams.has("password")) parsed.searchParams.set("password", "****");
  return parsed.toString().replace("%2A%2A%2A%2A", "****");
}

async function connect({ project, root }: DevContext, { name, type, target }: any): Promise<DbConnection> {
  const label = String(name || "").trim();
  if (type === "sqlite") {
    const file = path.isAbsolute(target) ? target : resolveIn(root, target);
    if (!sqlite.isSqlite(file)) throw new Error("that is not a SQLite database file");
    return toConnection(
      items.save<SavedConnection>(project.id, KIND, { name: label || path.basename(file), type, target: file })
    );
  }
  if (!/^postgres(ql)?:\/\//i.test(target)) {
    throw new Error("the address should look like postgres://user:password@localhost:5432/name");
  }
  await postgres.tables(target); // proves it works before saving
  const secret = encrypt(target);
  if (!secret) throw new Error("this computer has no keystore to protect the password, so it was not saved");
  const shown = withoutPassword(target);
  return toConnection(
    items.save<SavedConnection>(project.id, KIND, { name: label || new URL(target).pathname.slice(1), type, target: shown, secret })
  );
}

/** The driver and address behind a connection id. */
function open({ project, root }: DevContext, id: string) {
  if (id.startsWith(FILE_ID)) return { driver: sqlite, target: resolveIn(root, id.slice(FILE_ID.length)) };
  const saved = items.get<SavedConnection>(project.id, KIND, id);
  if (!saved) throw new Error("that connection was removed");
  if (saved.type === "sqlite") return { driver: sqlite, target: saved.target };
  return { driver: postgres, target: decrypt(saved.secret!) };
}

function clip(value: string | null): string | null {
  return value && value.length > MAX_CELL ? `${value.slice(0, MAX_CELL)}…` : value;
}

const handlers: DevHandlers = {
  "db.connections": connections,
  "db.connect": connect,
  "db.forget": ({ project }, { id }) => items.remove(project.id, KIND, id),
  "db.tables": (context, { id }) => {
    const { driver, target } = open(context, id);
    return driver.tables(target);
  },
  "db.query": async (context, { id, sql, allowChanges }) => {
    if (!String(sql || "").trim()) throw new Error("write a query first");
    const { driver, target } = open(context, id);
    const started = Date.now();
    const { columns, rows, changes } = await driver.query(target, sql, !!allowChanges);
    return {
      columns,
      rows: rows.slice(0, MAX_ROWS).map((row) => row.map(clip)),
      changes,
      truncated: rows.length > MAX_ROWS,
      ms: Date.now() - started,
    };
  },
};

export { handlers };
