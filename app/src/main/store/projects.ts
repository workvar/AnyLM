// Project records. Threads live in their own table; see threads.ts.
import { newId, open } from "../db";
import { saveProject } from "../db/rows";

interface ProjectRow {
  data: string;
}

interface SummaryRow extends ProjectRow {
  chat_count: number;
  last_thread: string | null;
}

function get(pid: string): Project | null {
  const row = open().prepare("SELECT data FROM projects WHERE id = ?").get(pid) as unknown as
    | ProjectRow
    | undefined;
  return row ? JSON.parse(row.data) : null;
}

function list(): ProjectSummary[] {
  const rows = open()
    .prepare(
      `SELECT p.data, COUNT(t.id) AS chat_count, MAX(t.updated_at) AS last_thread
       FROM projects p LEFT JOIN threads t ON t.project_id = p.id
       GROUP BY p.seq ORDER BY p.seq`
    )
    .all() as unknown as SummaryRow[];
  return rows.map((row) => {
    const p: Project = JSON.parse(row.data);
    return {
      id: p.id,
      name: p.name,
      model: p.model,
      archived: !!p.archived,
      contextCount: (p.contexts || []).length,
      chatCount: row.chat_count,
      updatedAt: [row.last_thread || "", p.createdAt || ""].sort()[1],
    };
  });
}

// Renderer-safe project: drop legacy inline chunks, which can be large.
function getPublic(pid: string): PublicProject | null {
  const p = get(pid);
  if (!p) return null;
  return {
    ...p,
    contexts: (p.contexts || []).map(({ chunks, ...c }) => ({
      ...c,
      // Vectors now live in Chroma; fall back to legacy inline chunks if present.
      chunkCount: c.chunkCount ?? (chunks || []).length,
      embedded: c.embedded ?? (chunks || []).some((ch) => Array.isArray(ch.vector)),
      embedError: c.embedError || null,
    })),
  };
}

function create({ name, instructions, model, folderPath }: Partial<Project>): Project {
  const project: Project = {
    id: newId(),
    name: name || "Untitled project",
    instructions: instructions || "",
    model: model || "",
    // On-disk folder for generated files (set by project-files.ensureFolder).
    folderPath: folderPath || "",
    contexts: [],
    archived: false,
    // Knowledge flow vs the general store (default: isolated).
    importGeneral: false,
    exportToGeneral: false,
    createdAt: new Date().toISOString(),
  };
  saveProject(open(), project);
  return project;
}

function update(pid: string, patch: Partial<Project>): Project | null {
  const current = get(pid);
  if (!current) return null;
  const next = { ...current, ...patch, id: pid };
  saveProject(open(), next);
  return next;
}

function remove(pid: string): boolean {
  open().prepare("DELETE FROM projects WHERE id = ?").run(pid);
  return true;
}

export { get, list, getPublic, create, update, remove };
