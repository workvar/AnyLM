// One chat turn, from the renderer's request to its last event.
import * as analytics from "../analytics";
import { activitySend } from "../activity";
import { resolveAgentSettings } from "../agents/settings";
import { conversationAttachments } from "../chat-attachments";
import * as contextRoot from "../context-root";
import { windowFor } from "../context-window";
import { coarseChatErrorCode } from "../ipc/error-codes";
import * as projectFiles from "../project-files";
import * as settings from "../settings";
import * as store from "../store";
import { finishTurn } from "./finish";
import { applyGovernance } from "./governance-gate";
import * as learn from "./learn";
import { createLoadProtection } from "./load-protection";
import { runMultiAgent, shouldPlan } from "./multi-agent";
import * as pending from "./pending";
import { createPhases, summaryOf } from "./phases";
import { prepare, promptEstimate } from "./prepare";
import { runSingleAgent } from "./single-agent";
import * as turns from "./turns";
import type { Act, ChatRequest, Send, Turn } from "./types";

interface Channels {
  signal: AbortSignal;
  send: Send;
  act: Act;
}

async function createTurn(
  request: ChatRequest,
  project: Project | null,
  { signal, send, act }: Channels
): Promise<Turn> {
  const { id, messages, skillOverrides } = request;
  const model = request.model || (project && project.model);
  if (!model) throw new Error("No model selected");
  return {
    id,
    model,
    numCtx: await windowFor(model),
    project,
    threadId: request.threadId || null,
    messages: messages as ChatMessage[],
    lastUser: ([...messages].reverse().find((m) => m.role === "user") as ChatMessage) || null,
    attachments: conversationAttachments(messages),
    useTools: !!request.useTools,
    skillOverrides: Array.isArray(skillOverrides) ? skillOverrides.filter(Boolean) : [],
    signal,
    send,
    act,
    ...pending.createPrompts({ id, projectId: project?.id || null, send, act }),
    warnings: [],
    tokens: { prompt: 0, completion: 0 },
    toolsRun: 0,
  };
}

/** Stop a turn: abort its model request and commands, and release its prompts. */
function stopChat(id: string): void {
  turns.cancel(id);
  pending.rejectAll(id);
}

async function runTurn(turn: Turn, phases: ReturnType<typeof createPhases>): Promise<void> {
  const startedAt = Date.now();
  const config = resolveAgentSettings(settings.read());
  const load = createLoadProtection(config.loadProtection, () => stopChat(turn.id));

  await applyGovernance(turn);
  const prepared = await prepare(turn);
  let text = "";
  // Skip all model work when memory is already over the limit.
  if (!load.check()) {
    load.start();
    try {
      let reply: string | null = null;
      if (await shouldPlan(turn, prepared, config)) {
        reply = await runMultiAgent(turn, prepared, config, phases, load);
      }
      text = reply ?? (await runSingleAgent(turn, prepared, phases));
    } finally {
      load.stop();
    }
  }
  const thoughtMs = phases.totalMs();
  const summary = summaryOf(thoughtMs, turn.toolsRun);
  turn.act({ kind: "done", thoughtMs, toolCount: turn.toolsRun, summary });
  finishTurn(turn, {
    text,
    promptEstimate: promptEstimate(prepared),
    startedAt,
    stopDetails: load.stopDetails(),
  });
}

async function startChat(send: Send, request: ChatRequest): Promise<void> {
  const { id } = request;
  const signal = turns.begin(id);
  let active = false;
  const act: Act = (event) => {
    active = true;
    activitySend(send, id, event);
  };
  const phases = createPhases(act);
  let turn: Turn | null = null;
  learn.turnStarted();
  try {
    const project = request.projectId ? store.get(request.projectId) : null;
    const folder = project ? projectFiles.ensureFolder(project) : null;
    turn = await createTurn(request, project, { signal, send, act });
    try {
      analytics.trackAiRequestStarted({ model: turn.model });
    } catch {
      // never throw into chat flow
    }
    const current = turn;
    await contextRoot.run(folder, project?.name, () => runTurn(current, phases));
  } catch (e) {
    // Close an open thinking span first so the ticker does not hang.
    phases.end();
    const thoughtMs = phases.totalMs();
    const toolCount = turn?.toolsRun || 0;
    if (active) {
      act({ kind: "done", thoughtMs, toolCount, summary: summaryOf(thoughtMs, toolCount) });
    }
    try {
      analytics.trackAiRequestFailed({ error_type: coarseChatErrorCode(e) });
    } catch {
      // never throw into chat flow
    }
    send("chat:error", { id, error: (e as Error).message });
  } finally {
    turns.end(id);
    learn.turnEnded();
  }
}

export { startChat, stopChat };
