// Writes new training examples with a local Ollama model, from a description
// of the task and a few examples of your own.
import * as ollama from "../../ollama";
import type { JobHandle } from "../jobs";
import type { Example } from "./shape";

const PER_CALL = 8;
const SCHEMA = {
  type: "object",
  properties: {
    examples: {
      type: "array",
      items: { type: "object", properties: { prompt: { type: "string" }, completion: { type: "string" } }, required: ["prompt", "completion"] },
    },
  },
  required: ["examples"],
};

function ask(task: string, samples: string, seen: string[]): string {
  return [
    "You write training data for a small language model.",
    `The task the model must learn:\n${task.trim()}`,
    samples.trim() ? `Examples of good pairs, follow their style and length:\n${samples.trim()}` : "",
    `Write ${PER_CALL} new, varied examples as JSON: {"examples": [{"prompt": "...", "completion": "..."}]}.`,
    "Each prompt is what a user would send. Each completion is the ideal reply, correct and complete.",
    seen.length ? `Do not repeat these prompts:\n${seen.slice(-30).join("\n")}` : "",
  ].filter(Boolean).join("\n\n");
}

async function synthesize(teacher: string, task: string, samples: string, count: number, job: JobHandle): Promise<Example[]> {
  if (!task.trim()) throw new Error("describe the task first");
  const stop = new AbortController();
  job.onStop(() => stop.abort());
  const found = new Map<string, Example>();
  let misses = 0;
  while (found.size < count && misses < 5 && !stop.signal.aborted) {
    job.update(`Writing examples with ${teacher}`, found.size, count);
    try {
      const reply = await ollama.generate(teacher, ask(task, samples, [...found.keys()]), { format: SCHEMA, signal: stop.signal });
      const before = found.size;
      for (const e of JSON.parse(reply).examples || []) {
        const prompt = String(e.prompt || "").trim();
        const completion = String(e.completion || "").trim();
        if (prompt && completion && !found.has(prompt)) found.set(prompt, { prompt, completion });
      }
      misses = found.size > before ? 0 : misses + 1;
    } catch (e) {
      if (stop.signal.aborted) break;
      misses++;
      if (misses >= 5) throw e;
    }
  }
  if (!found.size) throw new Error(`${teacher} did not write any usable examples`);
  return [...found.values()].slice(0, count);
}

export { synthesize };
