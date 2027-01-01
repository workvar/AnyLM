// Questions a turn is waiting on: risky-tool confirmations and ask_user.
import * as pendingConfirmStore from "../pending-confirms";
import * as toolGrants from "../tool-grants";
import { labelFor } from "../activity-labels";
import type { Act, AskPayload, Send, ToolInfo } from "./types";

// How long a confirm blocks its tool call before auto-denying. Long, because an
// unanswered confirm is no longer lost: it is stored and re-offered later.
const CONFIRM_TIMEOUT_MS = 10 * 60_000;

interface PendingConfirm {
  id: string;
  tool: string;
  projectId: string | null;
  resolve: (approved: boolean) => void;
}

interface PendingAsk {
  id: string;
  resolve: (answer: string | null) => void;
}

const confirms = new Map<string, PendingConfirm>();
const asks = new Map<string, PendingAsk>();

function newToken(): string {
  return Math.random().toString(36).slice(2);
}

/** Builds the confirm / ask callbacks the tool loops use for one turn. */
function createPrompts(turn: { id: string; projectId: string | null; send: Send; act: Act }) {
  const { id, projectId, send, act } = turn;

  const confirm = (tool: ToolInfo, args: Record<string, unknown>): Promise<boolean> =>
    new Promise((resolve) => {
      const token = newToken();
      const info = { name: tool.name, description: tool.description };
      confirms.set(token, { resolve, id, tool: tool.name, projectId });
      act({ kind: "confirm", token, label: labelFor(tool.name), tool: info, args });
      send("chat:tool-confirm", { id, token, tool: info, args });
      // Unanswered confirms auto-deny so the loop cannot hang forever, but the
      // persisted record survives as an offer (see pending-confirms).
      setTimeout(() => expireConfirm(token), CONFIRM_TIMEOUT_MS);
    });

  const ask = (payload: AskPayload): Promise<string | null> =>
    new Promise((resolve) => {
      const token = newToken();
      asks.set(token, { resolve, id });
      act({ kind: "status", text: "Waiting for your answer…" });
      act({ kind: "ask", token, question: payload.question, options: payload.options || [] });
      send("chat:ask", { id, token, ...payload });
    });

  return { confirm, ask };
}

/** Deny a waiting confirm but keep its stored record, so it can be re-offered. */
function expireConfirm(token: string): void {
  const entry = confirms.get(token);
  if (!entry) return;
  confirms.delete(token);
  pendingConfirmStore.expire(token);
  entry.resolve(false);
}

function answerConfirm(
  token: string,
  approved: boolean,
  scope: "once" | "session" | "project"
): void {
  // The user answered, so the stored offer is settled either way.
  pendingConfirmStore.remove(token);
  const entry = confirms.get(token);
  if (!entry) return;
  confirms.delete(token);
  // "This session" / "Always in this project" stop the same tool asking
  // again; "once" (the default) stores nothing.
  if (approved && entry.tool) toolGrants.grant(entry.projectId, entry.tool, scope);
  entry.resolve(approved);
}

function answerAsk(token: string, answer: string | null): void {
  const entry = asks.get(token);
  if (!entry) return;
  asks.delete(token);
  entry.resolve(answer);
}

/** Unblock every wait owned by a stopped chat. Stopping is not an answer, so
 *  the stored confirm can still be approved from the conversation later. */
function rejectAll(id: string): void {
  for (const [token, entry] of confirms) if (entry.id === id) expireConfirm(token);
  for (const [token, entry] of asks) if (entry.id === id) answerAsk(token, null);
}

export { createPrompts, answerConfirm, answerAsk, rejectAll };
