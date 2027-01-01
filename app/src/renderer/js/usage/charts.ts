// The five dashboard charts, built from one report.
import { drawStacked } from "./bar-chart.js";
import { compact, duration, gb, pct, speed } from "./format.js";
import { drawLines, type LinePoint } from "./line-chart.js";
import { chartCard, fullTime, type Series } from "./svg.js";

type Drawn = { root: UiElement; redraw(): void };

function tokens(r: UsageReport): Drawn {
  const series: Series[] = [{ name: "Prompt", slot: 1 }, { name: "Generated", slot: 2 }];
  const card = chartCard("Tokens", series, "per bucket");
  const rows = r.buckets.map((b) => ({ at: b.at, values: [b.promptTokens, b.completionTokens] }));
  card.setTable(["Time", "Prompt", "Generated", "Calls", "Errors"], r.buckets.filter((b) => b.calls).map((b) => [fullTime(b.at), String(b.promptTokens), String(b.completionTokens), String(b.calls), String(b.errors)]));
  return { root: card.root, redraw: () => drawStacked(card.plot, series, rows, r.bucketMs, compact) };
}

function speedChart(r: UsageReport): Drawn {
  const names = [...new Set(r.speed.map((p) => p.model))];
  const series: Series[] = names.map((name, i) => ({ name, slot: i + 1 }));
  const card = chartCard("Generation speed", series, "tokens per second");
  const byAt = new Map<number, LinePoint>();
  for (const p of r.speed) {
    if (!byAt.has(p.at)) byAt.set(p.at, { at: p.at, values: {} });
    byAt.get(p.at)!.values[p.model] = p.tokensPerSecond;
  }
  const points = [...byAt.values()].sort((a, b) => a.at - b.at);
  card.setTable(["Time", ...names], points.map((p) => [fullTime(p.at), ...names.map((n) => speed(p.values[n]))]));
  return { root: card.root, redraw: () => drawLines(card.plot, series, points, r.from, r.to, r.bucketMs, (v) => String(Math.round(v))) };
}

function latency(r: UsageReport): Drawn {
  const series: Series[] = [{ name: "Median", slot: 1 }];
  const card = chartCard("Time to first token", series, "median per bucket");
  const points = r.buckets.filter((b) => b.firstTokenP50 != null).map((b) => ({ at: b.at, values: { Median: b.firstTokenP50 } }));
  card.setTable(["Time", "Median time to first token"], points.map((p) => [fullTime(p.at), duration(p.values.Median)]));
  return { root: card.root, redraw: () => drawLines(card.plot, series, points, r.from, r.to, r.bucketMs, (v) => duration(v)) };
}

function memory(r: UsageReport): Drawn {
  const series: Series[] = [{ name: "GPU memory", slot: 1 }, { name: "System memory", slot: 2 }];
  // Small models read better in MB.
  const peak = Math.max(0, ...r.load.map((l) => Math.max(l.vramGb, l.ramGb)));
  const [unit, factor] = peak > 0 && peak < 1 ? ["MB", 1000] : ["GB", 1];
  const card = chartCard("Models in memory", series, `${unit} held by Ollama, whole computer`);
  const points = r.load.map((l) => ({ at: l.at, values: { "GPU memory": l.vramGb * factor, "System memory": l.ramGb * factor } }));
  const show = (v: number) => (unit === "GB" ? gb(v) : `${Math.round(v)} MB`);
  card.setTable(["Time", "GPU memory", "System memory"], points.map((p) => [fullTime(p.at), show(p.values["GPU memory"]), show(p.values["System memory"])]));
  return { root: card.root, redraw: () => drawLines(card.plot, series, points, r.from, r.to, r.bucketMs, (v) => (unit === "GB" ? v.toFixed(1) : String(Math.round(v)))) };
}

function machine(r: UsageReport): Drawn {
  const series: Series[] = [{ name: "Processor", slot: 1 }, { name: "Memory", slot: 2 }];
  const card = chartCard("Computer load", series, "% busy, peak per interval");
  const points = r.load.map((l) => ({ at: l.at, values: { Processor: l.cpu, Memory: l.memUsed } }));
  card.setTable(["Time", "Processor", "Memory"], points.map((p) => [fullTime(p.at), pct(p.values.Processor), pct(p.values.Memory)]));
  return { root: card.root, redraw: () => drawLines(card.plot, series, points, r.from, r.to, r.bucketMs, pct) };
}

export const CHARTS = [tokens, speedChart, latency, memory, machine];
export type { Drawn };
