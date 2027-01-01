// Every 20 seconds, notes which models Ollama holds in memory and how busy the
// computer is, so the dashboard can chart load over time. Old samples and
// calls are pruned after 30 days.
import * as os from "os";
import { open } from "../db";
import { HOST } from "../model-info";
import { systemRamUsedPercent } from "../load-guard/system-memory";

const EVERY_MS = 20_000;
const KEEP_MS = 30 * 24 * 3600 * 1000;

interface LoadedModel {
  name: string;
  size: number;
  vram: number;
}

let timer: NodeJS.Timeout | null = null;
let lastCpu = os.cpus();
let latest: { at: number; models: LoadedModel[]; cpu: number; memUsed: number } | null = null;

/** Share of CPU time spent busy since the last sample, 0 to 100. */
function cpuBusy(): number {
  const now = os.cpus();
  let busy = 0;
  let total = 0;
  now.forEach((cpu, i) => {
    const before = lastCpu[i]?.times;
    if (!before) return;
    const t = cpu.times;
    const idle = t.idle - before.idle;
    const all = t.user + t.nice + t.sys + t.irq + t.idle - (before.user + before.nice + before.sys + before.irq + before.idle);
    busy += all - idle;
    total += all;
  });
  lastCpu = now;
  return total > 0 ? Math.round((busy / total) * 100) : 0;
}

async function loadedModels(): Promise<LoadedModel[] | null> {
  try {
    const res = await fetch(`${HOST}/api/ps`, { signal: AbortSignal.timeout(3000) });
    if (!res.ok) return null;
    const data = (await res.json()) as any;
    return (data.models || []).map((m: any) => ({ name: m.name, size: m.size || 0, vram: m.size_vram || 0 }));
  } catch {
    return null;
  }
}

async function sample(): Promise<void> {
  const models = await loadedModels();
  const cpu = cpuBusy();
  const memUsed = systemRamUsedPercent() ?? 0;
  latest = { at: Date.now(), models: models || [], cpu, memUsed };
  // Only while Ollama answers: a gap in the chart means Ollama was not running.
  if (!models) return;
  const vram = models.reduce((n, m) => n + m.vram, 0);
  const ram = models.reduce((n, m) => n + Math.max(0, m.size - m.vram), 0);
  try {
    open()
      .prepare("INSERT INTO model_load (at, models, ram_bytes, vram_bytes, cpu, mem_used) VALUES (?, ?, ?, ?, ?, ?)")
      .run(latest.at, JSON.stringify(models), ram, vram, cpu, memUsed);
  } catch (e) {
    console.warn("[usage] could not record load:", (e as Error).message);
  }
}

function prune(): void {
  const before = Date.now() - KEEP_MS;
  try {
    const db = open();
    db.prepare("DELETE FROM model_load WHERE at < ?").run(before);
    db.prepare("DELETE FROM model_calls WHERE at < ?").run(before);
  } catch {
    // A locked database is fine: the next start prunes.
  }
}

function startSampler(): void {
  if (timer) return;
  prune();
  void sample();
  timer = setInterval(() => void sample(), EVERY_MS);
  timer.unref();
}

function stopSampler(): void {
  if (timer) clearInterval(timer);
  timer = null;
}

/** The newest sample, taken now if there is none yet. */
async function liveLoad() {
  if (!latest || Date.now() - latest.at > EVERY_MS * 2) await sample();
  return latest!;
}

export { startSampler, stopSampler, liveLoad, type LoadedModel };
