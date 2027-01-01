// Splits examples into train, valid and test, and writes them as JSON Lines
// into the project's datasets folder.
import * as fs from "fs";
import * as path from "path";
import { pathSlug } from "../../path-slug";
import type { Example } from "./shape";

const MAX_CHARS = 60_000;

function shuffled<T>(items: T[], seed: number): T[] {
  let state = seed >>> 0 || 1;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const sizeOf = (e: Example) => JSON.stringify(e).length;

function formatOf(e: Example): DatasetFormat {
  return "messages" in e ? "chat" : "prompt" in e ? "instruction" : "text";
}

function freeFolder(root: string, name: string): string {
  const base = `datasets/${pathSlug(name, "dataset")}`;
  let folder = base;
  for (let n = 2; fs.existsSync(path.join(root, folder)); n++) folder = `${base}-${n}`;
  return folder;
}

function writeDataset(root: string, name: string, source: string, all: Example[], split: DatasetSplit): DatasetRecord {
  const kept = all.filter((e) => sizeOf(e) <= MAX_CHARS);
  if (kept.length < 4) throw new Error(`a dataset needs at least 4 examples; this one has ${kept.length}`);
  const order = shuffled(kept, split.seed);
  const test = Math.min(Math.round(order.length * split.test), order.length - 2);
  const valid = Math.min(Math.round(order.length * split.valid), order.length - test - 1);
  const parts = { test: order.slice(0, test), valid: order.slice(test, test + valid), train: order.slice(test + valid) };
  const folder = freeFolder(root, name);
  fs.mkdirSync(path.join(root, folder), { recursive: true });
  for (const [split_, examples] of Object.entries(parts)) {
    fs.writeFileSync(path.join(root, folder, `${split_}.jsonl`), examples.map((e) => JSON.stringify(e)).join("\n") + (examples.length ? "\n" : ""));
  }
  const sizes = kept.map(sizeOf);
  const chars = sizes.reduce((a, b) => a + b, 0);
  return {
    name, folder, format: formatOf(kept[0]), source,
    counts: { train: parts.train.length, valid: parts.valid.length, test: parts.test.length },
    // About four characters per token for English text.
    stats: { avgChars: Math.round(chars / kept.length), maxChars: Math.max(...sizes), estTokens: Math.round(chars / 4), dropped: all.length - kept.length },
  };
}

export { writeDataset };
