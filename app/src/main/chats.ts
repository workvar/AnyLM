// Standalone "general" chats, one database row each. Separate from projects:
// these are independent conversations (no per-project context).
import { newId, open } from "./db";
import { saveChat } from "./db/rows";
import * as settings from "./settings";
import { resolveNewChatUseTools } from "./chat-tools-seed";
import { resolveUseTools } from "./use-tools";

interface ChatRow {
  id: string;
  title: string;
  model: string;
  msg_count: number;
  updated_at: string;
}

function read(cid: string): StandaloneChat | null {
  const row = open().prepare("SELECT data FROM chats WHERE id = ?").get(cid) as
    | { data: string }
    | undefined;
  return row ? JSON.parse(row.data) : null;
}

// Sidebar summaries, most-recently-updated first.
function list(): ChatSummary[] {
  const rows = open()
    .prepare(
      `SELECT id, title, model, msg_count, updated_at FROM chats
       WHERE archived = 0 ORDER BY updated_at DESC, seq`
    )
    .all() as unknown as ChatRow[];
  return rows.map((c) => ({
    id: c.id,
    kind: "chat" as const,
    title: c.title,
    model: c.model,
    msgCount: c.msg_count,
    updatedAt: c.updated_at,
  }));
}

function get(cid: string): StandaloneChat | null {
  const chat = read(cid);
  // Normalise here so the renderer never has to guess what `undefined` means.
  return chat ? { ...chat, useTools: resolveUseTools(chat.useTools) } : null;
}

function create({ title, model, useTools }: Partial<StandaloneChat> = {}): StandaloneChat {
  const now = new Date().toISOString();
  const chat: StandaloneChat = {
    id: newId(),
    title: title || "New chat",
    model: model || "",
    messages: [],
    createdAt: now,
    updatedAt: now,
    useTools: resolveNewChatUseTools(useTools, settings.read().defaultUseToolsForChats),
  };
  saveChat(open(), chat);
  return chat;
}

function update(cid: string, patch: Partial<StandaloneChat>): StandaloneChat | null {
  const current = read(cid);
  if (!current) return null;
  const next = { ...current, ...patch, id: cid, updatedAt: new Date().toISOString() };
  saveChat(open(), next);
  return next;
}

function remove(cid: string): boolean {
  open().prepare("DELETE FROM chats WHERE id = ?").run(cid);
  return true;
}

export { list, get, create, update, remove };
