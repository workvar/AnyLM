// Runs one tool call for the single-agent loop and reports it to the renderer.
import { detailFor, labelFor } from "../activity-labels";
import type { ToolOutcome } from "../project-coding/summary";
import * as skillsExec from "../skills/exec";
import * as toolsExec from "../tools/exec";
import type { Prepared, Turn } from "./types";

const DENIED = /^denied|user denied|not approved/i;

/** Per-turn memory that stops the model repeating searches and fetches. */
interface TurnCache {
  fetchedUrls: Set<string>;
  searchedQueries: Set<string>;
}

function newTurnCache(): TurnCache {
  return { fetchedUrls: new Set(), searchedQueries: new Set() };
}

function execute(turn: Turn, prepared: Prepared, cache: TurnCache, name: string, args: any) {
  const { id, project, send, confirm, ask, signal } = turn;
  // Connector-skill tools (gcal_*, outlook_*) have their own executor.
  if (skillsExec.owns(name)) return skillsExec.execute(name, args, confirm);
  return toolsExec.execute(name, args, confirm, prepared.skillToolAllow, {
    projectId: project ? project.id : null,
    model: turn.model,
    prompt: turn.lastUser?.content || "",
    // A project the model created mid-turn, so the sidebar shows it at once.
    onProjectCreated: (p: unknown) => send("projects:created", p),
    // Generated documents surface as a clickable file card in the chat.
    onFile: (file: GeneratedFile) => send("chat:file", { id, ...file }),
    ask,
    signal,
    wantedFormat: prepared.explicitFormat,
    ...cache,
  });
}

function codingStatus(name: string): string | null {
  if (name === "run_shell") return "Using terminal";
  if (name === "write_file" || name === "create_directory") return "Generating code";
  return null;
}

async function runTool(
  turn: Turn,
  prepared: Prepared,
  cache: TurnCache,
  call: OllamaToolCall
): Promise<ToolOutcome> {
  const name = call.function?.name || "";
  const args = call.function?.arguments || {};
  const event = { kind: "tool" as const, name, label: labelFor(name), detail: detailFor(name, args), args };

  turn.act({ ...event, status: "running" });
  const output = String(await execute(turn, prepared, cache, name, args));
  turn.toolsRun += 1;
  turn.act({ ...event, status: "done", output: output.slice(0, 400) });

  const status = prepared.projectCoding ? codingStatus(name) : null;
  if (status) turn.act({ kind: "status", text: status });
  return {
    name,
    args: args && typeof args === "object" ? args : {},
    output,
    denied: DENIED.test(output),
  };
}

export { newTurnCache, runTool };
export type { TurnCache };
