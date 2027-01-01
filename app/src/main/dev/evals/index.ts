// Runs your own test prompts against several models and instructions.
import * as ollama from "../../ollama";
import type { DevContext, DevHandlers } from "../types";
import { readText } from "../folder";
import * as items from "../items";
import { linesIn, score } from "./checks";

const MAX_FILE_CHARS = 20_000;
const MAX_REPLY_CHARS = 20_000;

const running = new Map<string, AbortController>();

function promptFor(root: string, test: EvalCase): string {
  const files = linesIn(test.files).map((file) => {
    const text = readText(root, file);
    if (text === null) throw new Error(`${file} could not be read`);
    return `File: ${file}\n\`\`\`\n${text.slice(0, MAX_FILE_CHARS)}\n\`\`\``;
  });
  return [...files, test.prompt].join("\n\n");
}

async function runOne(
  root: string,
  test: items.Stored<EvalCase>,
  model: string,
  variant: EvalVariant,
  signal: AbortSignal
): Promise<EvalResult> {
  const result: EvalResult = {
    caseId: test.id, caseName: test.name, model, variant: variant.name,
    passed: 0, total: 0, failed: [], ms: 0, tokensPerSecond: null, reply: "", error: null,
  };
  const started = Date.now();
  try {
    const messages: ChatMessage[] = [{ role: "user", content: promptFor(root, test) }];
    if (variant.instructions.trim()) messages.unshift({ role: "system", content: variant.instructions });
    let firstAt = 0;
    const reply = await ollama.chatStream(model, messages, () => (firstAt ||= Date.now()), null, signal);
    result.ms = Date.now() - started;
    const writing = Date.now() - (firstAt || started);
    if (reply.completionTokens && writing > 0) {
      result.tokensPerSecond = Math.round((reply.completionTokens / writing) * 1000);
    }
    result.reply = reply.text.slice(0, MAX_REPLY_CHARS);
    Object.assign(result, score(reply.text, test));
  } catch (e) {
    result.ms = Date.now() - started;
    result.error = (e as Error).message;
  }
  return result;
}

async function runAll(
  { project, root, progress }: DevContext,
  { models, variants, caseIds }: DevMethods["evals.run"]["args"]
): Promise<items.Stored<EvalRun>> {
  if (running.has(project.id)) throw new Error("a test run is already in progress");
  const tests = items.list<EvalCase>(project.id, "eval").filter((t) => caseIds.includes(t.id));
  if (!tests.length || !models.length) throw new Error("choose at least one test and one model");
  const stop = new AbortController();
  running.set(project.id, stop);
  const results: EvalResult[] = [];
  const total = models.length * variants.length * tests.length;
  try {
    // One model at a time, so Ollama does not keep swapping them in memory.
    for (const model of models) {
      for (const variant of variants) {
        for (const test of tests) {
          if (stop.signal.aborted) break;
          progress("evals", `${test.name} on ${model}`, results.length, total);
          const result = await runOne(root, test, model, variant, stop.signal);
          if (!stop.signal.aborted) results.push(result);
        }
      }
    }
  } finally {
    running.delete(project.id);
  }
  const run: EvalRun = { models, variants, results, stopped: stop.signal.aborted };
  return items.save(project.id, "eval-run", run);
}

const handlers: DevHandlers = {
  "evals.run": runAll,
  "evals.stop": ({ project }) => {
    running.get(project.id)?.abort();
    return true;
  },
};

export { handlers };
