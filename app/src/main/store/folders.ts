// Subfolders that group a project's threads.
import { newId } from "../db";
import * as projects from "./projects";
import { clearFolder } from "./threads";

function listFolders(pid: string): ProjectFolder[] {
  return projects.get(pid)?.folders || [];
}

function addFolder(pid: string, name: string): ProjectFolder | null {
  if (!projects.get(pid)) return null;
  const folder = {
    id: newId(),
    name: name || "New folder",
    createdAt: new Date().toISOString(),
  };
  projects.update(pid, { folders: [...listFolders(pid), folder] });
  return folder;
}

function renameFolder(pid: string, fid: string, name: string): ProjectFolder | null {
  const folders = listFolders(pid);
  const folder = folders.find((f) => f.id === fid);
  if (!folder) return null;
  folder.name = name || folder.name;
  projects.update(pid, { folders });
  return folder;
}

// Removing a folder keeps its chats; they fall back to ungrouped.
function removeFolder(pid: string, fid: string): boolean {
  if (!projects.get(pid)) return false;
  projects.update(pid, { folders: listFolders(pid).filter((f) => f.id !== fid) });
  clearFolder(pid, fid);
  return true;
}

export { listFolders, addFolder, renameFolder, removeFolder };
