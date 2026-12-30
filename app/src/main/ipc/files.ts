// Project folders on disk, generated files, and artifacts.
import { ipcMain, dialog } from "electron";
import * as store from "../store";
import * as projectFiles from "../project-files";
import * as artifacts from "../artifacts";
import { fallbackDir } from "../documents/dest";
import * as openWith from "../open-with";
import * as graph from "../graph";
import * as analytics from "../analytics";

function registerFilesIpc(): void {
  // Project folder on disk: generated files, viewer reads, exports.
  ipcMain.handle("pfiles:default-base", () => projectFiles.defaultBase());
  ipcMain.handle("pfiles:pick-folder", async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog({
      title: "Choose project folder location",
      properties: ["openDirectory", "createDirectory"],
    });
    return canceled || !filePaths.length ? null : filePaths[0];
  });
  ipcMain.handle("pfiles:list", (_e, projectId) => projectFiles.listFiles(projectId));
  ipcMain.handle("graph:summary", (_e, projectId) => graph.summary(projectId || ""));
  ipcMain.handle("pfiles:read", (_e, { projectId, name }) => projectFiles.readFile(projectId, name));
  ipcMain.handle("pfiles:preview", (_e, { projectId, name }) =>
    projectFiles.previewFile(projectId, name)
  );
  ipcMain.handle("pfiles:save-md", (_e, { projectId, title, markdown }) =>
    projectFiles.saveMarkdown(projectId, title, markdown)
  );
  ipcMain.handle("pfiles:save-pdf", (_e, { projectId, title, html, text }) =>
    projectFiles.savePdf(projectId, title, html, text)
  );
  ipcMain.handle("pfiles:reveal", (_e, projectId) => projectFiles.reveal(projectId));
  ipcMain.handle("pfiles:show", (_e, { dir, name }) => projectFiles.showGenerated(dir, name));
  ipcMain.handle("pfiles:read-generated", (_e, { dir, name }) =>
    projectFiles.readGenerated(dir, name)
  );
  ipcMain.handle("pfiles:preview-generated", (_e, { dir, name }) =>
    projectFiles.previewGeneratedFile(dir, name)
  );
  ipcMain.handle("pfiles:open", async (_e, { dir, name }) => {
    const result = await projectFiles.openGenerated(dir, name);
    try {
      analytics.trackFileOpened({ source: "generated", feature: "viewer" });
    } catch {
      // never throw into IPC callers
    }
    return result;
  });
  ipcMain.handle("pfiles:apps-for", (_e, { dir, name }) => openWith.appsFor(dir, name));
  ipcMain.handle("pfiles:open-with", (_e, { dir, name, appId }) =>
    openWith.openWith(dir, name, appId)
  );
  ipcMain.handle("pfiles:exists", (_e, { dir, name }) => projectFiles.existsGenerated(dir, name));
  ipcMain.handle("pfiles:set-location", (_e, { projectId, dir }) =>
    projectFiles.ensureFolder(store.get(projectId), dir)
  );

  // Artifacts: list roots/files and gated delete (open/reveal via pfiles:open/show)
  ipcMain.handle("artifacts:list-roots", () => {
    const generatedDir = fallbackDir();
    const projects = store.list().map((s) => {
      const p = store.get(s.id);
      return { id: s.id, name: s.name, folderPath: p?.folderPath ?? "" };
    });
    return artifacts.listArtifactRoots(projects, generatedDir);
  });
  ipcMain.handle("artifacts:list-files", (_e, dir: string) => {
    const generatedDir = fallbackDir();
    const projects = store.list().map((s) => {
      const p = store.get(s.id);
      return { id: s.id, name: s.name, folderPath: p?.folderPath ?? "" };
    });
    const roots = artifacts.artifactAllowedRoots(projects, generatedDir);
    return artifacts.listArtifactFiles(dir, roots);
  });
  ipcMain.handle("artifacts:delete", (_e, { dir, name }: { dir: string; name: string }) => {
    const generatedDir = fallbackDir();
    const projects = store.list().map((s) => {
      const p = store.get(s.id);
      return { id: s.id, name: s.name, folderPath: p?.folderPath ?? "" };
    });
    const roots = artifacts.artifactAllowedRoots(projects, generatedDir);
    return artifacts.deleteArtifact(dir, name, roots);
  });
}

export { registerFilesIpc };
