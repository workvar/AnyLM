// Writes for threads and chats that keep the list columns in step with the
// JSON record. Shared by the stores and by the one-time import.
import type { DatabaseSync } from "node:sqlite";

function saveThread(db: DatabaseSync, projectId: string, t: ProjectThread): void {
  db.prepare(
    `INSERT INTO threads (id, project_id, title, folder_id, archived, msg_count, updated_at, data)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (project_id, id) DO UPDATE SET
       title = excluded.title, folder_id = excluded.folder_id, archived = excluded.archived,
       msg_count = excluded.msg_count, updated_at = excluded.updated_at, data = excluded.data`
  ).run(
    t.id,
    projectId,
    t.title || "",
    t.folderId || null,
    t.archived ? 1 : 0,
    (t.messages || []).length,
    t.updatedAt || "",
    JSON.stringify(t)
  );
}

function saveChat(db: DatabaseSync, c: StandaloneChat): void {
  db.prepare(
    `INSERT INTO chats (id, title, model, archived, msg_count, updated_at, data)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET
       title = excluded.title, model = excluded.model, archived = excluded.archived,
       msg_count = excluded.msg_count, updated_at = excluded.updated_at, data = excluded.data`
  ).run(
    c.id,
    c.title || "",
    c.model || "",
    c.archived ? 1 : 0,
    (c.messages || []).length,
    c.updatedAt || "",
    JSON.stringify(c)
  );
}

/** Threads have their own table, so they never go into the project record. */
function saveProject(db: DatabaseSync, project: Project): void {
  const { threads, ...record } = project;
  db.prepare(
    `INSERT INTO projects (id, data) VALUES (?, ?)
     ON CONFLICT (id) DO UPDATE SET data = excluded.data`
  ).run(project.id, JSON.stringify(record));
}

export { saveThread, saveChat, saveProject };
