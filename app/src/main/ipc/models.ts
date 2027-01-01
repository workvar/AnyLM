// Ollama status and model management.
import { ipcMain } from "electron";
import * as ollama from "../ollama";
import { windowFor } from "../context-window";
import * as governance from "../governance";
import * as modelCatalog from "../model-catalog";
import * as ollamaSetup from "../ollama-setup/runtime";
import * as analytics from "../analytics";
import { coarseOllamaError } from "./error-codes";

function registerModelsIpc(): void {
  // Ollama
  ipcMain.handle("ollama:status", () => ollama.status());
  ipcMain.handle("ollama:probe", () => ollamaSetup.probeRuntime());
  ipcMain.handle("ollama:start", async () => {
    const result = await ollamaSetup.startRuntime();
    if (result.ok) analytics.trackOllamaSetupCompleted();
    else analytics.trackOllamaSetupFailed({ error_type: coarseOllamaError(result.error) });
    return result;
  });
  ipcMain.handle("ollama:openDownload", () => ollamaSetup.openDownload());
  // Chat-eligible models, filtered through model-allowlist policies.
  ipcMain.handle("models:list", async () => {
    const models = await ollama.listModels();
    return governance.filterModels(models);
  });
  ipcMain.handle("models:info", (_e, model) => windowFor(model));
  ipcMain.handle("models:delete", (_e, model) => ollama.deleteModel(model));
  ipcMain.handle("models:system", () => modelCatalog.systemInfo());
  ipcMain.handle("models:catalog", async () => {
    modelCatalog.preloadRemote();
    return modelCatalog.popularCatalog();
  });
  ipcMain.handle("models:search", async (_e, query: string, installedOnly?: boolean) => {
    return modelCatalog.searchCatalog(query || "", { installedOnly: !!installedOnly });
  });

  // Streaming model pull: progress is pushed on "models:pull-progress".
  ipcMain.on("models:pull", (event, model) => {
    const send = (payload) => {
      if (!event.sender.isDestroyed()) event.sender.send("models:pull-progress", payload);
    };
    ollama.pull(model, send).then(() => {
      if (!event.sender.isDestroyed()) event.sender.send("models:pull-complete", {});
    }).catch((err) => {
      send({ error: err.message });
    });
  });

  ipcMain.on("models:cancel-pull", (_e, model) => {
    // Cancel is handled by the fetch abort in ollama.js
    // For now, we will just log it
    console.log("Cancel pull requested for:", model);
  });
}

export { registerModelsIpc };
