// Chat threads inside a project, one row each.
import { newId, open } from "../db";
import { saveThread } from "../db/rows";
import { applyProjectDefaultUseTools } from "../project-tools";
import { resolveUseTools } from "../use-tools";
import * as projects from "./projects";

interface ThreadRow {
  id: string;
  title: string;
  folder_id: string | null;
  msg_count: number;
  updated_at: string;
}

function read(pid: string, tid: string): ProjectThread | null {
  const row = open()
    .prepare("SELECT data FROM threads WHERE project_id = ? AND id = ?")
    .get(pid, tid) as { data: string } | undefined;
  return row ? JSON.parse(row.data) : null;
}

function readAll(pid: string): ProjectThread[] {
  const rows = open()
    .prepare("SELECT data FROM threads WHERE project_id = ? ORDER BY seq")
    .all(pid) as unknown as Array<{ data: string }>;
  return rows.map((row) => JSON.parse(row.data));
}

function listThreads(pid: string): ThreadSummary[] {
  const rows = open()
    .prepare(
      `SELECT id, title, folder_id, msg_count, updated_at FROM threads
       WHERE project_id = ? AND archived = 0 ORDER BY updated_at DESC, seq`
    )
    .all(pid) as unknown as ThreadRow[];
  return rows.map((t) => ({
    id: t.id,
    title: t.title,
    folderId: t.folder_id,
    msgCount: t.msg_count,
    updatedAt: t.updated_at,
  }));
}

// Threads of every active project for the global recents list, newest first.
function recentThreads(): ThreadRecent[] {
  const rows = open()
    .prepare(
      `SELECT id, project_id, title, msg_count, updated_at FROM threads
       WHERE archived = 0 ORDER BY updated_at DESC, seq`
    )
    .all() as unknown as Array<ThreadRow & { project_id: string }>;
  const active = new Map(projects.list().filter((p) => !p.archived).map((p) => [p.id, p]));
  return rows.flatMap((t) => {
    const project = active.get(t.project_id);
    if (!project) return [];
    return {
      kind: "thread" as const,
      id: t.id,
      projectId: project.id,
      projectName: project.name,
      title: t.title,
      model: project.model,
      msgCount: t.msg_count,
      updatedAt: t.updated_at,
    };
  });
}

function getThread(pid: string, tid: string): ProjectThread | null {
  const thread = read(pid, tid);
  if (!thread) return null;
  // Normalise here so the renderer never has to guess what `undefined` means.
  return { ...thread, useTools: resolveUseTools(thread.useTools, projects.get(pid)?.defaultUseTools) };
}

function createThread(
  pid: string,
  { title, folderId, useTools }: Partial<ProjectThread> = {}
): ProjectThread | null {
  const project = projects.get(pid);
  if (!project) return null;
  const now = new Date().toISOString();
  const thread: ProjectThread = {
    id: newId(),
    title: title || "New chat",
    folderId: folderId || null,
    messages: [],
    createdAt: now,
    updatedAt: now,
    useTools: resolveUseTools(useTools, project.defaultUseTools),
  };
  saveThread(open(), pid, thread);
  return thread;
}

function updateThread(pid: string, tid: string, patch: Partial<ProjectThread>): ProjectThread | null {
  const current = read(pid, tid);
  if (!current) return null;
  const next = { ...current, ...patch, id: tid, updatedAt: new Date().toISOString() };
  saveThread(open(), pid, next);
  return next;
}

function deleteThread(pid: string, tid: string): boolean {
  open().prepare("DELETE FROM threads WHERE project_id = ? AND id = ?").run(pid, tid);
  return true;
}

/** Set the project's default and apply it to the threads it already has. */
function setDefaultUseTools(pid: string, enabled: boolean): PublicProject | null {
  const project = projects.get(pid);
  if (!project) return null;
  project.threads = readAll(pid);
  applyProjectDefaultUseTools(project, enabled);
  for (const thread of project.threads) saveThread(open(), pid, thread);
  projects.update(pid, { defaultUseTools: project.defaultUseTools });
  return projects.getPublic(pid);
}

/** Ungroup every thread in a folder, without marking them as updated. */
function clearFolder(pid: string, fid: string): void {
  for (const thread of readAll(pid)) {
    if (thread.folderId === fid) saveThread(open(), pid, { ...thread, folderId: null });
  }
}

export {
  listThreads,
  recentThreads,
  getThread,
  createThread,
  updateThread,
  deleteThread,
  setDefaultUseTools,
  clearFolder,
};
