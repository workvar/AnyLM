// Training examples from this project's own chats: your messages and the
// replies you kept, without tool calls.
import * as store from "../../store";
import type { Example } from "./shape";

const MAX_TURNS = 12;

function fromChats(projectId: string): Example[] {
  const project = store.get(projectId);
  if (!project) throw new Error("the project no longer exists");
  const examples: Example[] = [];
  for (const summary of store.listThreads(projectId)) {
    const thread = store.getThread(projectId, summary.id);
    const messages = (thread?.messages || [])
      .filter((m: any) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim() && !m.tool_calls)
      .map((m: any) => ({ role: m.role, content: m.content.trim() }));
    // Cut into examples that each end with a reply.
    for (let end = 1; end < messages.length; end++) {
      if (messages[end].role !== "assistant" || messages[end - 1].role !== "user") continue;
      const start = Math.max(0, end + 1 - MAX_TURNS);
      const turn = messages.slice(start, end + 1);
      if (project.instructions?.trim()) turn.unshift({ role: "system", content: project.instructions.trim() });
      examples.push({ messages: turn });
    }
  }
  if (!examples.length) throw new Error("this project's chats have no question and reply pairs yet");
  return examples;
}

export { fromChats };
