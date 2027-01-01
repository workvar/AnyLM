// General knowledge base, Customize, the embedding model, and backend status.
import { ipcMain } from "electron";
import * as chroma from "../chroma";
import * as vectorstore from "../vectorstore";
import * as embed from "../embed";
import * as settings from "../settings";
import * as proxy from "../proxy/server";
import * as userContext from "../user-context";
import * as startupDeps from "../startup-deps";

function registerKnowledgeIpc(): void {
  // Local OpenAI-compatible endpoint (was the backend's /v1 controller).
  ipcMain.handle("proxy:status", () => proxy.status());

  // General knowledge base
  ipcMain.handle("knowledge:count", () => vectorstore.count());
  ipcMain.handle("knowledge:clear", async () => {
    await vectorstore.clear();
    return true;
  });

  // Customize: personal context applied to every chat.
  ipcMain.handle("usercontext:get", () => userContext.get());
  ipcMain.handle("usercontext:set", (_e, patch) => userContext.set(patch));

  // Embedding model (RAG)
  ipcMain.handle("embed:status", async () => ({
    model: embed.EMBED_MODEL,
    installed: await embed.isInstalled(),
  }));
  ipcMain.handle("embed:requirements", () => embed.requirements());
  ipcMain.handle("embed:state", () => embed.getState());
  // Streaming install: progress is pushed on "embed:progress".
  ipcMain.on("embed:install", (event) => {
    const send = (payload) => {
      if (!event.sender.isDestroyed()) event.sender.send("embed:progress", payload);
    };
    embed.install(send);
  });

  // Memory backend (Chroma) reachability, for the sidebar status dot.
  ipcMain.handle("chroma:status", async () => {
    const s = settings.read();
    return {
      ok: await chroma.available(),
      host: `${s.chromaHost || "localhost"}:${s.chromaPort || 8000}`,
    };
  });

  // Bundled + external dependency report from the pre-window startup check.
  ipcMain.handle("startup:deps", async () => {
    return startupDeps.getLastReport() ?? (await startupDeps.ensureReady());
  });
  ipcMain.handle("startup:retry", () => startupDeps.ensureReady());
}

export { registerKnowledgeIpc };
