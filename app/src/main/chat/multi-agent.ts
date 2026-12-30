// The multi-agent path: decide whether a turn is worth planning, then run the
// plan's steps and merge their findings into one reply.
import { classifyComplexity } from "../agents/classify";
import { isPreferentialKnowledge, leanComplexity } from "../agents/complexity";
import { runOrchestratedTurn } from "../agents/orchestrator";
import { planTurn } from "../agents/planner";
import { assignKinds } from "../agents/router";
import { modelForRole, modelForStepKind, type resolveAgentSettings } from "../agents/settings";
import type { StepResult } from "../agents/types";
import { makeWorkers } from "../agents/workers";
import * as ollama from "../ollama";
import type { LoadProtection } from "./load-protection";
import type { Phases } from "./phases";
import type { Prepared, Turn } from "./types";

type AgentConfig = ReturnType<typeof resolveAgentSettings>;

/** generate() that counts its tokens toward the turn. */
function meteredGenerate(turn: Turn) {
  return async (model: string, prompt: string): Promise<string> => {
    const r = await ollama.generateWithUsage(model, prompt, { signal: turn.signal });
    turn.tokens.prompt += r.promptTokens;
    turn.tokens.completion += r.completionTokens;
    return r.text;
  };
}

// A cheap heuristic decides first; a model call only settles the ambiguous
// middle ground.
async function shouldPlan(turn: Turn, prepared: Prepared, config: AgentConfig): Promise<boolean> {
  const text = turn.lastUser?.content || "";
  // Project coding owns scaffolding through the single-agent loop, which
  // avoids parallel tool steps dumping code into the reply.
  if (!config.enabled || !text || prepared.projectCoding) return false;
  const { docs, images } = turn.attachments;
  const lean = leanComplexity({
    text,
    useTools: turn.useTools,
    hasProject: !!turn.project,
    hasAttachments: !!(docs.length || images.length),
  });
  if (lean !== "ambiguous") return lean === "complex";
  const preferMulti = turn.useTools || !!turn.project;
  try {
    const mode = await classifyComplexity({
      model: modelForRole(config, "router", turn.model),
      text,
      preferMulti,
      generate: meteredGenerate(turn),
    });
    return mode === "multi";
  } catch {
    return preferMulti;
  }
}

function findingsPrompt(results: StepResult[]): string {
  const notes = results
    .map((r, i) => `Worker ${i + 1} (${r.ok ? "ok" : "error"}): ${r.output || r.error || "(no output)"}`)
    .join("\n\n");
  return (
    `Findings gathered by worker agents for this turn:\n\n${notes}\n\n` +
    "Use these findings to write the final reply to the user. Do not mention " +
    "that the work was delegated to worker agents.\n\n" +
    "If any worker reported disputed or unknown claims, surface that uncertainty " +
    "clearly in the final reply. Do not invent citations."
  );
}

async function synthesize(
  turn: Turn,
  prepared: Prepared,
  config: AgentConfig,
  phases: Phases,
  results: StepResult[]
): Promise<string> {
  for (const r of results) {
    turn.tokens.prompt += r.promptTokens || 0;
    turn.tokens.completion += r.completionTokens || 0;
  }
  const messages: ChatMessage[] = [
    ...prepared.full,
    { role: "system", content: findingsPrompt(results) },
  ];
  const listener = phases.listen("Writing reply…", (text) =>
    turn.send("chat:chunk", { id: turn.id, text })
  );
  phases.start();
  const model = modelForRole(config, "synthesize", turn.model);
  const reply = await ollama.chatStream(model, messages, listener.onPiece, null, turn.signal);
  phases.end();
  turn.tokens.prompt += reply.promptTokens || 0;
  turn.tokens.completion += reply.completionTokens || 0;
  return reply.text;
}

function workersFor(turn: Turn, prepared: Prepared, config: AgentConfig) {
  const { id, project, threadId, confirm, ask, act, send, signal } = turn;
  return makeWorkers({
    project,
    threadId,
    toolModel: modelForRole(config, "toolExecutor", turn.model),
    modelForKind: (kind) => modelForStepKind(config, kind, turn.model),
    toolDefs: prepared.toolDefs,
    skillToolAllow: prepared.skillToolAllow,
    toolSystemPrompt: prepared.toolInstructions || null,
    confirm,
    ask,
    act,
    signal,
    onFile: (file) => send("chat:file", { id, ...file }),
    onToolCall: () => {
      turn.toolsRun += 1;
    },
    wantedFormat: prepared.explicitFormat,
    isCancelled: () => signal.aborted,
  });
}

/**
 * Run the turn as a plan. Returns null when planning failed, so the caller
 * uses the standard loop. Only planning falls back: a later failure is thrown,
 * because re-running the turn could repeat tools that already had effects.
 */
async function runMultiAgent(
  turn: Turn,
  prepared: Prepared,
  config: AgentConfig,
  phases: Phases,
  load: LoadProtection
): Promise<string | null> {
  const { act } = turn;
  const text = turn.lastUser!.content;
  act({ kind: "status", text: "Planning…" });
  const result = await runOrchestratedTurn(text, {
    maxParallel: config.maxParallel,
    beforeWave: () => load.beforeWave(config.maxParallel),
    planTurn: () =>
      planTurn({
        model: modelForRole(config, "planner", turn.model),
        userText: text,
        preferentialKnowledge: isPreferentialKnowledge(text),
        generate: meteredGenerate(turn),
      }),
    assignKinds,
    runStep: workersFor(turn, prepared, config),
    synthesize: (_ctx, results) => synthesize(turn, prepared, config, phases, results),
    act,
    isCancelled: () => turn.signal.aborted,
  });
  if (!result.fellBack) return result.text;
  act({ kind: "status", text: "Falling back to standard chat…" });
  return null;
}

export { shouldPlan, runMultiAgent };
