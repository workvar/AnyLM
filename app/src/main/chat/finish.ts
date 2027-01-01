// Ends a turn: meter usage, tell the renderer, and remember the exchange.
import * as analytics from "../analytics";
import * as auth from "../auth";
import * as governance from "../governance";
import * as memory from "../memory";
import * as projectFiles from "../project-files";
import * as scheduler from "../scheduler";
import { estimateText } from "../tokens";
import * as vectorstore from "../vectorstore";
import * as learn from "./learn";
import type { Turn } from "./types";

interface Ending {
  text: string;
  /** Prompt tokens to report when Ollama gave no count. */
  promptEstimate: number;
  startedAt: number;
  /** Extra chat:done fields when memory pressure stopped the turn. */
  stopDetails: Record<string, unknown>;
}

function trackReceived(turn: Turn, text: string, usage: ChatUsage, startedAt: number): void {
  const counts = { prompt_tokens: usage.promptTokens, completion_tokens: usage.completionTokens };
  try {
    analytics.trackMessage({
      direction: "received",
      role: "assistant",
      model: turn.model,
      text,
      ...counts,
    });
    analytics.trackAiRequestCompleted({
      model: turn.model,
      duration_bucket: analytics.durationBucket(Date.now() - startedAt),
      ...counts,
    });
  } catch {
    // never throw into chat flow
  }
}

/** Project chats build shared project memory; standalone ones feed the
 *  general knowledge base. */
function remember(turn: Turn, text: string): void {
  const { project, threadId, lastUser } = turn;
  if (!lastUser || !text) return;
  const exchange = { userText: lastUser.content, assistantText: text };
  if (!project) {
    const joined = `${lastUser.content}\n${text}`;
    vectorstore.add([{ text: joined, source: "chat" }]).catch(() => {});
    return;
  }
  memory.remember({ projectId: project.id, threadId, ...exchange }).catch(() => {});
  if (!turn.signal.aborted) {
    learn.add({ projectId: project.id, threadId, model: turn.model, ...exchange });
  }
  // Decisions log is opt-in per project (Settings → "Auto-log exchanges").
  if (project.autoLog) projectFiles.appendLog(project.id, exchange);
}

function finishTurn(turn: Turn, { text, promptEstimate, startedAt, stopDetails }: Ending): void {
  const { model, lastUser, tokens, warnings } = turn;
  const promptTokens = tokens.prompt || promptEstimate;
  const completionTokens = tokens.completion || estimateText(text);

  governance.report(model, promptTokens, completionTokens);
  scheduler.checkSoon(); // fire limit alerts promptly if a threshold was crossed
  // Compliance logging: stored server-side only for orgs that enabled it.
  if (lastUser && text) {
    auth
      .request("POST", "/logs", { model, prompt: lastUser.content, response: text, flags: warnings })
      .catch(() => {});
  }

  const used = promptTokens + completionTokens;
  const usage: ChatUsage = {
    tokens: used,
    ctx: turn.numCtx,
    percent: Math.min(100, Math.round((used / turn.numCtx) * 100)),
    promptTokens,
    completionTokens,
    measured: !!(tokens.prompt || tokens.completion),
  };
  const stopped = turn.signal.aborted;
  turn.send("chat:done", { id: turn.id, full: text, stopped, ...stopDetails, usage });
  trackReceived(turn, text, usage, startedAt);
  remember(turn, text);
}

export { finishTurn };
