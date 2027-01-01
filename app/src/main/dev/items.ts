// Small per-project records: saved API requests, tasks, model tests, rules,
// database connections and enabled library docs.
import { newId, open } from "../db";
import type { DevHandlers } from "./types";

type Stored<T> = T & { id: string; createdAt: string; updatedAt: string };

interface Row {
  id: string;
  data: string;
  created_at: string;
  updated_at: string;
}

/** Kinds the renderer may read and write; others have their own handlers. */
const PUBLIC_KINDS = new Set<string>(["request", "task", "eval", "eval-run", "rule"]);

function toItem<T>(row: Row): Stored<T> {
  return { ...JSON.parse(row.data), id: row.id, createdAt: row.created_at, updatedAt: row.updated_at };
}

function list<T>(projectId: string, kind: string): Stored<T>[] {
  const rows = open()
    .prepare("SELECT * FROM project_items WHERE project_id = ? AND kind = ? ORDER BY seq")
    .all(projectId, kind) as unknown as Row[];
  return rows.map((row) => toItem<T>(row));
}

function get<T>(projectId: string, kind: string, id: string): Stored<T> | null {
  const row = open()
    .prepare("SELECT * FROM project_items WHERE project_id = ? AND kind = ? AND id = ?")
    .get(projectId, kind, id) as unknown as Row | undefined;
  return row ? toItem<T>(row) : null;
}

function save<T extends object>(projectId: string, kind: string, data: T, id = newId()): Stored<T> {
  const now = new Date().toISOString();
  const { id: _id, createdAt, updatedAt, ...fields } = data as any;
  open()
    .prepare(
      `INSERT INTO project_items (id, project_id, kind, data, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT (project_id, kind, id) DO UPDATE SET
         data = excluded.data, updated_at = excluded.updated_at`
    )
    .run(id, projectId, kind, JSON.stringify(fields), now, now);
  return get<T>(projectId, kind, id)!;
}

function remove(projectId: string, kind: string, id: string): boolean {
  const result = open()
    .prepare("DELETE FROM project_items WHERE project_id = ? AND kind = ? AND id = ?")
    .run(projectId, kind, id);
  return Number(result.changes) > 0;
}

function checked(kind: string): string {
  if (!PUBLIC_KINDS.has(kind)) throw new Error(`unknown record type "${kind}"`);
  return kind;
}

const handlers: DevHandlers = {
  "items.list": ({ project }, { kind }) => list(project.id, checked(kind)),
  "items.save": ({ project }, { kind, id, data }) => save(project.id, checked(kind), data, id),
  "items.remove": ({ project }, { kind, id }) => remove(project.id, checked(kind), id),
};

export { list, get, save, remove, handlers };
export type { Stored };
