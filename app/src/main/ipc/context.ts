// Reference files a project can draw on, and files attached to a chat.
import { withUsage } from "../usage/scope";
import { ipcMain } from "electron";
import * as context from "../context";
import { extractFile, joinSections } from "../extract";
import * as store from "../store";
import * as vectorstore from "../vectorstore";

interface AddRequest {
  projectId: string;
  importId: string;
  file: FileUpload;
}

async function addFile(
  { projectId, file }: AddRequest,
  onProgress: (progress: ContextProgress) => void
): Promise<void> {
  const project = store.get(projectId);
  if (!project) throw new Error("the project no longer exists");
  const contextId = store.newId();
  const { text, ...details } = await context.ingest({
    projectId,
    contextId,
    model: project.model,
    name: file.name,
    bytes: Buffer.from(file.bytes),
    onProgress,
  });
  const saved = store.addContext(projectId, {
    id: contextId,
    name: file.name,
    chars: text.length,
    ...details,
  });
  if (!saved) {
    // Deleted while the file was being read.
    await context.removeContext(projectId, contextId);
    throw new Error("the project no longer exists");
  }
  // Knowledge flowing OUT: mirror this file into the general store, and into
  // the organization's shared store when the project opts in.
  if (project.exportToGeneral || project.shareToOrg) {
    vectorstore
      .add([{ text, source: `project:${project.name}` }], { toOrg: !!project.shareToOrg })
      .catch(() => {});
  }
}

function registerContextIpc(): void {
  // Failures come back as values: a rejected invoke reaches the renderer
  // wrapped in Electron's own wording.
  ipcMain.handle("context:add", async (event, request: AddRequest): Promise<ContextAddResult> => {
    const onProgress = (progress: ContextProgress) => {
      if (event.sender.isDestroyed()) return;
      event.sender.send("context:progress", { importId: request.importId, ...progress });
    };
    let error: string | null = null;
    try {
      await withUsage({ projectId: request.projectId, source: "Context" }, () => addFile(request, onProgress));
    } catch (e) {
      error = (e as Error).message;
    }
    return { project: store.getPublic(request.projectId), error };
  });
  ipcMain.handle("context:remove", async (_e, { projectId, contextId }) => {
    await context.removeContext(projectId, contextId).catch(() => {});
    return store.removeContext(projectId, contextId);
  });
  ipcMain.handle("files:read-text", async (_e, file: FileUpload): Promise<FileTextResult> => {
    try {
      const { sections } = await extractFile(file.name, Buffer.from(file.bytes));
      return { text: joinSections(sections), error: null };
    } catch (e) {
      return { text: "", error: (e as Error).message };
    }
  });
}

export { registerContextIpc };
