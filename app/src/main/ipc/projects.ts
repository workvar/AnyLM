// Projects, threads, and subfolders.
import { ipcMain } from "electron";
import * as store from "../store";
import * as context from "../context";
import * as memory from "../memory";
import * as graph from "../graph";
import * as projectFiles from "../project-files";
import * as analytics from "../analytics";

function registerProjectsIpc(): void {
  // Projects
  ipcMain.handle("projects:list", () => store.list());
  ipcMain.handle("projects:get", (_e, id) => store.getPublic(id));
  ipcMain.handle("projects:create", (_e, data) => {
    const project = store.create(data || {});
    let custom: string | null = null;
    if (data?.folderPath) custom = String(data.folderPath);
    else if (data?.folderBase) custom = projectFiles.childPath(data.folderBase, project.name);
    projectFiles.ensureFolder(project, custom);
    try {
      analytics.trackProjectCreated();
    } catch {
      // never throw into IPC callers
    }
    return store.get(project.id);
  });
  ipcMain.handle("projects:update", (_e, { id, patch }) => {
    const updated = store.update(id, patch);
    if (updated) {
      try {
        analytics.trackProjectUpdated({ title: updated.name });
      } catch {
        // never throw into IPC callers
      }
    }
    return updated;
  });
  ipcMain.handle("projects:setDefaultUseTools", (_e, { id, enabled }) =>
    store.setDefaultUseTools(id, !!enabled)
  );
  ipcMain.handle("projects:delete", (_e, id) => {
    // Drop the project's context chunks, shared memory, and learned facts.
    context.removeProject(id).catch(() => {});
    memory.forget(id).catch(() => {});
    graph.forget(id);
    const removed = store.remove(id);
    if (removed) {
      try {
        analytics.trackProjectDeleted();
      } catch {
        // never throw into IPC callers
      }
    }
    return removed;
  });

  // Per-project chat threads
  ipcMain.handle("threads:list", (_e, projectId) => store.listThreads(projectId));
  ipcMain.handle("threads:get", (_e, { projectId, threadId }) =>
    store.getThread(projectId, threadId)
  );
  ipcMain.handle("threads:create", (_e, { projectId, data }) =>
    store.createThread(projectId, data || {})
  );
  ipcMain.handle("threads:update", (_e, { projectId, threadId, patch }) =>
    store.updateThread(projectId, threadId, patch)
  );
  ipcMain.handle("threads:delete", (_e, { projectId, threadId }) =>
    store.deleteThread(projectId, threadId)
  );

  // Subfolders inside a project
  ipcMain.handle("folders:list", (_e, projectId) => store.listFolders(projectId));
  ipcMain.handle("folders:add", (_e, { projectId, name }) => store.addFolder(projectId, name));
  ipcMain.handle("folders:rename", (_e, { projectId, folderId, name }) =>
    store.renameFolder(projectId, folderId, name)
  );
  ipcMain.handle("folders:remove", (_e, { projectId, folderId }) =>
    store.removeFolder(projectId, folderId)
  );
}

export { registerProjectsIpc };
