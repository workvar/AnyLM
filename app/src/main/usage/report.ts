// The dashboard's numbers for one time range: totals, tokens over time,
// speed per model, load, and the latest calls.
import { open } from "../db";
import { mean, percentile, present, speedOf, totalsOf, type CallRow } from "./stats";

/** About 24 to 48 buckets whatever the range. */
const BUCKETS = [5, 15, 30, 60, 180, 360, 720, 1440].map((m) => m * 60_000);
const MAX_SPEED_MODELS = 4;

function callsBetween(projectId: string | null, from: number, to: number): CallRow[] {
  const where = projectId ? "project_id = ? AND at >= ? AND at < ?" : "at >= ? AND at < ?";
  const args = projectId ? [projectId, from, to] : [from, to];
  return open().prepare(`SELECT * FROM model_calls WHERE ${where} ORDER BY at`).all(...args) as unknown as CallRow[];
}

function groupBy<T>(rows: T[], key: (row: T) => string | number): Map<string | number, T[]> {
  const groups = new Map<string | number, T[]>();
  for (const row of rows) {
    const k = key(row);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(row);
  }
  return groups;
}

function loadBetween(from: number, to: number, bucketMs: number): UsageLoadPoint[] {
  const rows = open().prepare("SELECT at, ram_bytes, vram_bytes, cpu, mem_used FROM model_load WHERE at >= ? AND at < ? ORDER BY at").all(from, to) as any[];
  // One point per bucket keeps long ranges light; the peak shows load best.
  const step = Math.max(60_000, bucketMs / 4);
  return [...groupBy(rows, (r) => Math.floor(r.at / step) * step)].map(([at, group]) => ({
    at: Number(at),
    ramGb: Math.max(...group.map((r) => r.ram_bytes)) / 1e9,
    vramGb: Math.max(...group.map((r) => r.vram_bytes)) / 1e9,
    cpu: Math.max(...group.map((r) => r.cpu)),
    memUsed: Math.max(...group.map((r) => r.mem_used)),
  }));
}

function report(projectId: string | null, hours: number): UsageReport {
  const to = Date.now();
  const span = Math.max(1, hours) * 3600_000;
  const from = to - span;
  const bucketMs = BUCKETS.find((b) => span / b <= 48) || BUCKETS[BUCKETS.length - 1];
  const rows = callsBetween(projectId, from, to);
  const before = callsBetween(projectId, from - span, from);
  const bucketOf = (at: number) => Math.floor(at / bucketMs) * bucketMs;

  const byBucket = groupBy(rows, (r) => bucketOf(r.at));
  const buckets: UsageBucket[] = [];
  for (let at = bucketOf(from); at <= to; at += bucketMs) {
    const group = byBucket.get(at) || [];
    buckets.push({
      at,
      calls: group.length,
      promptTokens: group.reduce((n, r) => n + r.prompt_tokens, 0),
      completionTokens: group.reduce((n, r) => n + r.completion_tokens, 0),
      errors: group.filter((r) => !r.ok).length,
      firstTokenP50: percentile(present(group.map((r) => r.first_token_ms)), 50),
    });
  }

  const byModel = groupBy(rows, (r) => r.model);
  const models: UsageModelRow[] = [...byModel].map(([model, group]) => ({
    model: String(model),
    ...totalsOf(group),
    loadMs: mean(present(group.map((r) => (r.load_ms && r.load_ms > 50 ? r.load_ms : null)))),
    lastAt: group[group.length - 1].at,
  })).sort((a, b) => b.promptTokens + b.completionTokens - (a.promptTokens + a.completionTokens));

  // Speed lines for the busiest few models; the table lists every model.
  const shown = new Set(models.filter((m) => m.tokensPerSecond != null).slice(0, MAX_SPEED_MODELS).map((m) => m.model));
  const speed: UsageSpeedPoint[] = [];
  for (const [at, group] of byBucket) {
    for (const [model, mine] of groupBy(group.filter((r) => shown.has(r.model)), (r) => r.model)) {
      const tps = mean(present(mine.map(speedOf)));
      if (tps != null) speed.push({ at: Number(at), model: String(model), tokensPerSecond: tps });
    }
  }

  const sources = [...groupBy(rows, (r) => r.source)].map(([source, group]) => ({
    source: String(source),
    calls: group.length,
    tokens: group.reduce((n, r) => n + r.prompt_tokens + r.completion_tokens, 0),
  })).sort((a, b) => b.tokens - a.tokens);

  const recent: UsageCall[] = rows.slice(-25).reverse().map((r) => ({
    at: r.at, model: r.model, kind: r.kind, source: r.source,
    promptTokens: r.prompt_tokens, completionTokens: r.completion_tokens,
    durationMs: r.duration_ms, firstTokenMs: r.first_token_ms, tokensPerSecond: speedOf(r),
    ok: !!r.ok, stopped: !!r.aborted, error: r.error,
  }));

  return {
    from, to, bucketMs,
    totals: totalsOf(rows),
    previous: { calls: before.length, tokens: before.reduce((n, r) => n + r.prompt_tokens + r.completion_tokens, 0) },
    buckets,
    speed: speed.sort((a, b) => a.at - b.at),
    models,
    sources,
    load: loadBetween(from, to, bucketMs),
    recent,
  };
}

export { report };
