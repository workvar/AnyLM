// One channel for all Dev tools calls. Failures come back as values, because
// Electron wraps a rejected call in wording of its own.
import { withUsage } from "../usage/scope";
import { ipcMain } from "electron";
import { handlers } from "../dev";
import type { DevContext } from "../dev/types";
import { WITHOUT_PROJECT as ML_WITHOUT_PROJECT } from "../ml";
import { WITHOUT_PROJECT as USAGE_WITHOUT_PROJECT } from "../usage";
import * as projectFiles from "../project-files";
import * as store from "../store";

interface DevCall {
  method: DevMethod;
  projectId: string;
  args: any;
}

/** Asked while creating a project, before there is one. */
const WITHOUT_PROJECT = new Set<DevMethod>(["templates.list", ...ML_WITHOUT_PROJECT, ...USAGE_WITHOUT_PROJECT]);

function registerDevIpc(): void {
  ipcMain.handle("dev:call", async (event, { method, projectId, args }: DevCall) => {
    try {
      if (!Object.hasOwn(handlers, method)) throw new Error(`unknown call "${method}"`);
      const handler = handlers[method] as (context: DevContext | null, args: unknown) => unknown;
      if (WITHOUT_PROJECT.has(method) && !store.get(projectId)) return { value: await handler(null, args || {}) };
      const project = store.get(projectId);
      if (!project) throw new Error("the project no longer exists");
      const root = projectFiles.ensureFolder(project);
      if (!root) throw new Error("the project's folder could not be opened");
      const progress: DevContext["progress"] = (scope, text, done, total) => {
        const update: DevProgress = { projectId, scope, text, done, total };
        if (!event.sender.isDestroyed()) event.sender.send("dev:progress", update);
      };
      const source = method.startsWith("ml.") ? "Model studio" : "Dev tools";
      return { value: await withUsage({ projectId, source }, () => handler({ project, root, progress }, args || {})) };
    } catch (e) {
      return { error: (e as Error).message || "something went wrong" };
    }
  });
}

export { registerDevIpc };
