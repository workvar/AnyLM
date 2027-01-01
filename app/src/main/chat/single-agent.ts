// The standard chat loop: the model replies or calls tools, results are
// appended, and the model is called again until it answers.
import * as contextRoot from "../context-root";
import {
  DOCUMENT_GENERATE_NUDGE,
  recordToolRound,
  shouldNudgeDocumentGenerate,
  type DocNudgeState,
} from "../documents/doc-nudge";
import { MAX_TOOL_ROUNDS, needsFinalAnswer } from "../final-answer";
import * as ollama from "../ollama";
import { buildProjectSummary, type ToolOutcome } from "../project-coding/summary";
import { modelSupportsThink } from "../think";
import { recoverToolCalls } from "../tools/recover-tool-calls";
import { writeFinalAnswer } from "./final-pass";
import type { Phases } from "./phases";
import { newTurnCache, runTool } from "./run-tool";
import { trimToolResults } from "./trim-tools";
import type { Prepared, Turn } from "./types";

/** One model call. Falls back to a call without `think` if the model rejects it. */
async function callModel(turn: Turn, prepared: Prepared, phases: Phases) {
  const { id, model, send, signal } = turn;
  const { full, toolDefs, projectCoding } = prepared;
  const listener = phases.listen(projectCoding ? "Generating code" : "Writing reply…", (text) => {
    // Coding turns end in a file summary instead of streamed source.
    if (!projectCoding) send("chat:chunk", { id, text });
  });
  const call = (think?: boolean) =>
    ollama.chatStream(model, full, listener.onPiece, toolDefs, signal, think);

  phases.start();
  let result: ChatStreamResult;
  if (modelSupportsThink(model)) {
    try {
      result = await call(true);
    } catch (e) {
      if (listener.started()) throw e;
      result = await call();
    }
  } else {
    result = await call();
  }
  phases.end();
  turn.tokens.prompt += result.promptTokens || 0;
  turn.tokens.completion += result.completionTokens || 0;
  return result;
}

/** Small models often paste tool JSON into the reply; turn it back into calls. */
function recoverCalls(turn: Turn, prepared: Prepared, result: ChatStreamResult): ChatStreamResult {
  if (!prepared.toolDefs || result.toolCalls.length || !result.text || result.aborted) return result;
  const allowed = prepared.toolDefs.map((d) => d.function.name);
  const recovered = recoverToolCalls(result.text, allowed);
  if (!recovered.calls.length) return result;
  // Strip the JSON from the visible reply too: the renderer keeps its own copy.
  turn.send("chat:replace", { id: turn.id, text: recovered.cleanedText });
  return { ...result, text: recovered.cleanedText, toolCalls: recovered.calls };
}

async function runSingleAgent(turn: Turn, prepared: Prepared, phases: Phases): Promise<string> {
  const { act, signal } = turn;
  const { full, toolDefs, projectCoding } = prepared;
  const cache = newTurnCache();
  const outcomes: ToolOutcome[] = [];
  let text = "";
  let rounds = 0;
  let hitRoundCap = false;
  let nudge: DocNudgeState = {
    documentIntent: prepared.wantsDocument,
    researchOnlyRounds: 0,
    attemptedGenerate: false,
    nudged: false,
  };

  while (!signal.aborted) {
    if (rounds > 0) act({ kind: "status", text: "Continuing with tool results…" });
    trimToolResults(full, turn.numCtx);
    const result = recoverCalls(turn, prepared, await callModel(turn, prepared, phases));
    text = result.text || "";
    const calls = result.toolCalls;
    if (!toolDefs || !calls.length) break;
    // This leaves `text` empty (the model spent the round on tool calls),
    // which is why the cap has to be recorded, not just hit.
    if (rounds >= MAX_TOOL_ROUNDS) {
      hitRoundCap = true;
      break;
    }
    rounds += 1;
    act({ kind: "status", text: `Running ${calls.length} tool${calls.length === 1 ? "" : "s"}…` });
    full.push({ role: "assistant", content: text, tool_calls: calls });
    for (const call of calls) {
      if (signal.aborted) break;
      const outcome = await runTool(turn, prepared, cache, call);
      outcomes.push(outcome);
      full.push({ role: "tool", content: outcome.output, tool_name: outcome.name });
    }
    // After two research-only rounds on a document turn, remind the model to
    // call generate_document (at most once).
    nudge = recordToolRound(nudge, calls.map((c) => c.function?.name || ""));
    if (shouldNudgeDocumentGenerate(nudge)) {
      full.push({ role: "system", content: DOCUMENT_GENERATE_NUDGE });
      nudge = { ...nudge, nudged: true };
    }
  }

  const stopped = signal.aborted;
  if (needsFinalAnswer({ text, stopped, toolsRun: turn.toolsRun, hitRoundCap })) {
    text = await writeFinalAnswer(turn, prepared, text, hitRoundCap);
  }
  // Stopped mid-turn: still summarize whatever tools already landed.
  if (projectCoding && (!stopped || outcomes.length)) {
    act({ kind: "status", text: "Writing summary" });
    text = buildProjectSummary({
      root: contextRoot.get() || "",
      outcomes,
      docsNote: prepared.docsNote,
      modelText: text,
    });
    turn.send("chat:replace", { id: turn.id, text });
  }
  return text;
}

export { runSingleAgent };
