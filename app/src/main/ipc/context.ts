// Reference files a project can draw on.
import { ipcMain } from "electron";
import * as store from "../store";
import * as context from "../context";
import * as vectorstore from "../vectorstore";

function registerContextIpc(): void {
  // Context: chunk + embed on add so chunks (and vectors) are stored for retrieval.
  ipcMain.handle("context:add", async (_e, { projectId, file }) => {
    const project = store.get(projectId);
    if (!project) throw new Error("Project not found");
    const contextId = store.newId();
    const { summary, chunkCount, embedded } = await context.ingest({
      projectId,
      contextId,
      model: project.model,
      name: file.name,
      content: file.content,
    });
    store.addContext(projectId, {
      id: contextId,
      name: file.name,
      chars: (file.content || "").length,
      summary,
      chunkCount,
      embedded,
    });
    // Knowledge flowing OUT: mirror this doc into the general store, and into
    // the organization's shared store when the project opts in.
    if (project.exportToGeneral || project.shareToOrg) {
      vectorstore
        .add([{ text: file.content || "", source: `project:${project.name}` }], {
          toOrg: !!project.shareToOrg,
        })
        .catch(() => {});
    }
    return store.getPublic(projectId);
  });
  ipcMain.handle("context:remove", async (_e, { projectId, contextId }) => {
    await context.removeContext(projectId, contextId).catch(() => {});
    return store.removeContext(projectId, contextId);
  });
}

export { registerContextIpc };
