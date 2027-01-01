// Writes one row per model call. Never throws: metering must not break a chat.
import { currentScope } from "./scope";

type CallKind = "chat" | "generate" | "embed";

interface CallInfo {
  model: string;
  kind: CallKind;
  startedAt: number;
  firstTokenAt?: number | null;
  promptTokens?: number;
  completionTokens?: number;
  /** Ollama's last frame, with durations in nanoseconds. */
  frame?: { load_duration?: number; prompt_eval_duration?: number; eval_duration?: number } | null;
  aborted?: boolean;
  error?: string | null;
  /** Overrides the scope, for callers outside any project such as the API proxy. */
  source?: string;
}

const ms = (ns?: number) => (ns ? ns / 1e6 : null);

function recordCall(info: CallInfo): void {
  try {
    // Loaded here, not at the top, so importing the Ollama client stays free of Electron.
    const { open } = require("../db") as typeof import("../db");
    const scope = currentScope();
    const f = info.frame || {};
    open()
      .prepare(
        `INSERT INTO model_calls (at, project_id, model, kind, source, prompt_tokens, completion_tokens,
          duration_ms, first_token_ms, load_ms, prompt_ms, eval_ms, ok, aborted, error)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        info.startedAt,
        scope.projectId,
        info.model,
        info.kind,
        info.source || scope.source,
        info.promptTokens || 0,
        info.completionTokens || 0,
        Date.now() - info.startedAt,
        info.firstTokenAt ? info.firstTokenAt - info.startedAt : null,
        ms(f.load_duration),
        ms(f.prompt_eval_duration),
        ms(f.eval_duration),
        info.error ? 0 : 1,
        info.aborted ? 1 : 0,
        info.error ? info.error.slice(0, 300) : null
      );
  } catch (e) {
    console.warn("[usage] could not record a model call:", (e as Error).message);
  }
}

export { recordCall, type CallInfo, type CallKind };
