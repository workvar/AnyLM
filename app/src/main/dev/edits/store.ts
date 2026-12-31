// The file changes AIs made, as before and after text.
import { newId, open } from "../../db";

interface EditRecord {
  id: string;
  project_id: string;
  path: string;
  before: string | null;
  after: string;
  model: string;
  prompt: string;
  status: "open" | "kept" | "rejected";
  learned: number;
  created_at: string;
}

type NewEdit = Pick<EditRecord, "path" | "before" | "after" | "model" | "prompt">;

function add(projectId: string, edit: NewEdit): void {
  open()
    .prepare(
      `INSERT INTO ai_edits (id, project_id, path, before, after, model, prompt, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      newId(), projectId, edit.path, edit.before, edit.after, edit.model, edit.prompt,
      new Date().toISOString()
    );
}

function recent(projectId: string, limit: number): EditRecord[] {
  return open()
    .prepare("SELECT * FROM ai_edits WHERE project_id = ? ORDER BY seq DESC LIMIT ?")
    .all(projectId, limit) as unknown as EditRecord[];
}

/** Every edit to one file, oldest first. */
function forFile(projectId: string, path: string): EditRecord[] {
  return open()
    .prepare("SELECT * FROM ai_edits WHERE project_id = ? AND path = ? ORDER BY seq")
    .all(projectId, path) as unknown as EditRecord[];
}

function get(projectId: string, id: string): EditRecord {
  const edit = open()
    .prepare("SELECT * FROM ai_edits WHERE project_id = ? AND id = ?")
    .get(projectId, id) as unknown as EditRecord | undefined;
  if (!edit) throw new Error("that edit is no longer recorded");
  return edit;
}

function setStatus(id: string, status: EditRecord["status"]): void {
  open().prepare("UPDATE ai_edits SET status = ? WHERE id = ?").run(status, id);
}

function setLearned(id: string): void {
  open().prepare("UPDATE ai_edits SET learned = 1 WHERE id = ?").run(id);
}

/** Follow a file or folder that was moved. */
function renamePath(projectId: string, from: string, to: string): void {
  open()
    .prepare(
      `UPDATE ai_edits SET path = ? || substr(path, length(?) + 1)
       WHERE project_id = ? AND (path = ? OR substr(path, 1, length(?) + 1) = ? || '/')`
    )
    .run(to, from, projectId, from, from, from);
}

export { add, recent, forFile, get, setStatus, setLearned, renamePath };
export type { EditRecord };
