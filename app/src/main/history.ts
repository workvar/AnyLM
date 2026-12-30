// Keeps the whole conversation in play.
//
// The full message list is sent as-is while it fits the model's context
// window. Past that point the oldest turns are folded into one summary block
// instead of being dropped, so early decisions survive into later replies.
//
// Summarizing costs a model call, so a summary is kept and reused until the
// messages after it no longer fit.
import { createHash } from "crypto";
import * as ollama from "./ollama";
import { estimateMessages } from "./tokens";

// Share of the window left for the reply and tool results.
const RESERVE = 0.35;
// When folding, aim well below the budget so the next few turns fit too.
const FOLD_TARGET = 0.5;
// Never fold away the most recent turns, however long they are.
const KEEP_RECENT = 6;
const MAX_SUMMARIES = 50;

interface Fitted {
  messages: ChatMessage[];
  /** How many messages the summary replaced; 0 when everything fit as-is. */
  folded: number;
}

interface FitOptions {
  systemTokens?: number;
  signal?: AbortSignal;
  onFold?: () => void;
}

/** Summary text by hash of the exact messages it covers. */
const summaries = new Map<string, string>();

function hashOf(messages: ChatMessage[]): string {
  const hash = createHash("sha256");
  for (const m of messages) hash.update(`${m.role}\0${m.content || ""}\0`);
  return hash.digest("hex");
}

function keepSummary(key: string, summary: string): void {
  if (summaries.size >= MAX_SUMMARIES) summaries.delete(summaries.keys().next().value!);
  summaries.set(key, summary);
}

/** The conversation as text, with long messages shortened to fit `maxChars`. */
function transcript(messages: ChatMessage[], maxChars: number): string {
  const perMessage = Math.max(200, Math.floor(maxChars / messages.length));
  return messages
    .map((m) => {
      const text = m.content || "";
      const shown = text.length > perMessage ? `${text.slice(0, perMessage)}…` : text;
      return `${m.role === "user" ? "User" : "Assistant"}: ${shown}`;
    })
    .join("\n\n");
}

async function summarize(
  model: string,
  messages: ChatMessage[],
  ctx: number,
  signal?: AbortSignal
): Promise<string> {
  const prompt =
    "Summarize the earlier part of this conversation. Preserve names, decisions, " +
    "numbers, file names, and open questions; drop pleasantries. Reply with the " +
    "summary only.\n\n---\n" +
    transcript(messages, Math.floor(ctx * 0.6) * 4);
  return (await ollama.generate(model, prompt, { signal })).trim();
}

/** How many recent messages fit in `budget`, never fewer than KEEP_RECENT. */
function recentThatFit(messages: ChatMessage[], budget: number): number {
  let keep = KEEP_RECENT;
  while (keep < messages.length - 1 && estimateMessages(messages.slice(-(keep + 1))) <= budget) {
    keep++;
  }
  return keep;
}

/** The longest already-summarized start of the conversation, if the rest fits. */
function reuse(messages: ChatMessage[], budget: number): Fitted | null {
  if (!summaries.size) return null;
  for (let count = messages.length - KEEP_RECENT; count > 0; count--) {
    const summary = summaries.get(hashOf(messages.slice(0, count)));
    if (!summary) continue;
    const fitted = withSummary(summary, messages, count);
    return estimateMessages(fitted.messages) <= budget ? fitted : null;
  }
  return null;
}

function withSummary(summary: string, messages: ChatMessage[], count: number): Fitted {
  const block: ChatMessage = {
    role: "system",
    content: `Earlier in this conversation (${count} messages, summarized):\n\n${summary}`,
  };
  return { messages: [block, ...messages.slice(count)], folded: count };
}

/** Fit `messages` into a window of `ctx` tokens, summarizing the oldest ones. */
async function fit(
  model: string,
  messages: ChatMessage[],
  ctx: number,
  { systemTokens = 0, signal, onFold }: FitOptions = {}
): Promise<Fitted> {
  const budget = Math.max(512, Math.floor(ctx * (1 - RESERVE)) - systemTokens);
  if (messages.length <= KEEP_RECENT || estimateMessages(messages) <= budget) {
    return { messages, folded: 0 };
  }
  const reused = reuse(messages, budget);
  if (reused) return reused;

  const count = messages.length - recentThatFit(messages, Math.floor(budget * FOLD_TARGET));
  const older = messages.slice(0, count);
  onFold?.();
  try {
    const summary = await summarize(model, older, ctx, signal);
    if (!summary) return { messages, folded: 0 };
    keepSummary(hashOf(older), summary);
    return withSummary(summary, messages, count);
  } catch {
    // Summarizing failed: send everything and let the model handle it.
    return { messages, folded: 0 };
  }
}

export { fit };
