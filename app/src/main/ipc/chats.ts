// Standalone chats, titles, summaries, and recents.
import { ipcMain } from "electron";
import * as ollama from "../ollama";
import { withUsage } from "../usage/scope";
import * as store from "../store";
import * as chats from "../chats";
import * as analytics from "../analytics";

function registerChatsIpc(): void {
  // Generate a short title from a conversation (for auto-naming chats).
  ipcMain.handle("chat:title", async (_e, { model, messages, projectId }) => {
    const transcript = (messages || [])
      .slice(0, 6)
      .map((m) => `${m.role === "user" ? "User" : "Assistant"}: ${m.content}`)
      .join("\n");
    const prompt =
      "Write a short, specific title (3 to 6 words) for this conversation. " +
      "Reply with the title only — no quotes, no punctuation at the end.\n\n---\n" +
      transcript;
    return withUsage({ projectId: projectId || null, source: "Titles" }, () => ollama.generate(model, prompt));
  });

  // Summarize a conversation (used to "compact" into a fresh thread).
  ipcMain.handle("chat:summarize", async (_e, { model, messages, projectId }) => {
    const transcript = (messages || [])
      .map((m) => `${m.role === "user" ? "User" : "Assistant"}: ${m.content}`)
      .join("\n\n");
    const prompt =
      "Summarize the following conversation concisely, preserving key facts, " +
      "decisions, names, and open questions so it can continue seamlessly. " +
      "Reply with the summary only.\n\n---\n" +
      transcript;
    return withUsage({ projectId: projectId || null, source: "Summaries" }, () => ollama.generate(model, prompt));
  });

  // Standalone chats
  ipcMain.handle("chats:list", () => chats.list());
  ipcMain.handle("chats:get", (_e, id) => chats.get(id));
  ipcMain.handle("chats:create", (_e, data) => {
    const chat = chats.create(data);
    try {
      const title =
        (data && typeof data === "object" && (data.title || data.name)) || undefined;
      analytics.trackChatCreated({
        title: typeof title === "string" ? title : undefined,
      });
    } catch {
      // never throw into IPC callers
    }
    return chat;
  });
  ipcMain.handle("chats:update", (_e, { id, patch }) => chats.update(id, patch));
  ipcMain.handle("chats:delete", (_e, id) => chats.remove(id));

  // Global recents: standalone chats + project threads, newest first.
  ipcMain.handle("recents:list", (_e, limit) => {
    const standalone = chats.list();
    const threads = store.recentThreads();
    return [...standalone, ...threads]
      .sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""))
      .slice(0, limit || 40);
  });
}

export { registerChatsIpc };
