// Turns rows into training examples, and guesses which columns hold what.
import type { Table } from "./read";

type Example = Record<string, unknown>;

const PROMPT = /^(prompt|question|input|instruction|query|user|text_in|source|request)$/i;
const ANSWER = /^(completion|answer|output|response|reply|target|assistant|label|text_out)$/i;
const SYSTEM = /^(system|system_prompt|context)$/i;
const TEXT = /^(text|content|body|document)$/i;

/** Rows that are already examples: chat messages, prompt and completion, or text. */
function readyFormat(objects: Example[] | null): DatasetFormat | null {
  const first = objects?.[0];
  if (!first) return null;
  if (Array.isArray(first.messages)) return "chat";
  if ("prompt" in first && "completion" in first) return "instruction";
  if (typeof first.text === "string" && Object.keys(first).length === 1) return "text";
  return null;
}

function guessMapping(columns: string[]): DatasetMapping {
  const find = (re: RegExp) => columns.find((c) => re.test(c.trim()));
  const prompt = find(PROMPT);
  const completion = find(ANSWER);
  if (prompt && completion) return { format: "instruction", prompt, completion, system: find(SYSTEM) };
  const text = find(TEXT) || (columns.length === 1 ? columns[0] : undefined);
  if (text) return { format: "text", text };
  return { format: "instruction", prompt: columns[0], completion: columns[1] };
}

function column(table: Table, name: string | undefined): number {
  const index = name ? table.columns.indexOf(name) : -1;
  if (index < 0) throw new Error(`choose which column holds the ${name ? `"${name}"` : "needed"} text`);
  return index;
}

/** Examples in the shape the trainers read; empty rows are skipped. */
function toExamples(table: Table, mapping: DatasetMapping, ready: DatasetFormat | null): Example[] {
  if (ready && table.objects) {
    const keep = ready === "chat" ? ["messages", "tools"] : ready === "instruction" ? ["prompt", "completion"] : ["text"];
    return table.objects.map((o) => Object.fromEntries(keep.filter((k) => k in o).map((k) => [k, o[k]])));
  }
  if (mapping.format === "text") {
    const t = column(table, mapping.text);
    return table.rows.map((row) => ({ text: row[t].trim() })).filter((e) => e.text);
  }
  const p = column(table, mapping.prompt);
  const c = column(table, mapping.completion);
  const s = mapping.system ? table.columns.indexOf(mapping.system) : -1;
  return table.rows
    .filter((row) => row[p]?.trim() && row[c]?.trim())
    .map((row) => {
      if (mapping.format === "instruction" && s < 0) return { prompt: row[p].trim(), completion: row[c].trim() };
      const messages = [{ role: "user", content: row[p].trim() }, { role: "assistant", content: row[c].trim() }];
      if (s >= 0 && row[s]?.trim()) messages.unshift({ role: "system", content: row[s].trim() });
      return { messages };
    });
}

export { readyFormat, guessMapping, toExamples };
export type { Example };
