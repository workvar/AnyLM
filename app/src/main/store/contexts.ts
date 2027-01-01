// Display records for a project's reference files. The text itself is stored
// as chunks in Chroma; see ../context.
import { newId } from "../db";
import * as projects from "./projects";

function addContext(pid: string, ctx: Partial<ProjectContext>): ProjectContext | null {
  const project = projects.get(pid);
  if (!project) return null;
  const entry = { id: newId(), addedAt: new Date().toISOString(), ...ctx } as ProjectContext;
  projects.update(pid, { contexts: [...(project.contexts || []), entry] });
  return entry;
}

function removeContext(pid: string, cid: string): boolean {
  const project = projects.get(pid);
  if (!project) return false;
  projects.update(pid, { contexts: (project.contexts || []).filter((c) => c.id !== cid) });
  return true;
}

export { addContext, removeContext };
