// Hands work from a panel to a chat in the same project.
import { sendMessage } from "../chat.js";
import { setModelDropdown } from "../dropdown.js";
import { el } from "../dom.js";
import { state } from "../state.js";
import { fetchThreads, openThread } from "../threads.js";

interface Ask {
  title: string;
  prompt: string;
  model?: string;
}

async function openChat({ title, prompt, model }: Ask): Promise<string> {
  state.current = state.viewProject;
  const thread = await window.api.createThread(state.current.id, { title, useTools: true });
  await fetchThreads();
  await openThread(thread.id);
  if (model && !state.current.modelLocked) setModelDropdown(state.models, model);
  el("chat-input").value = prompt;
  el("chat-input").dispatchEvent(new Event("input"));
  return thread.id;
}

/** Open a new chat with the question written, ready for you to send. */
export async function draftChat(ask: Ask): Promise<void> {
  await openChat(ask);
  el("chat-input").focus();
}

/** Open a new chat and send at once. `finished` settles with the reply. */
export async function startChat(ask: Ask): Promise<{ threadId: string; finished: Promise<void> }> {
  const threadId = await openChat(ask);
  return { threadId, finished: sendMessage() };
}
