// Model usage recorded by the app: calls, tokens, speed and load.
// Ambient on purpose (no imports or exports); merges into dev.d.ts.

interface UsageTotals {
  calls: number;
  promptTokens: number;
  completionTokens: number;
  errors: number;
  stopped: number;
  /** Generated tokens per second, averaged over calls that report it. */
  tokensPerSecond: number | null;
  firstTokenP50: number | null;
  firstTokenP95: number | null;
  durationP50: number | null;
}

interface UsageBucket {
  at: number;
  calls: number;
  promptTokens: number;
  completionTokens: number;
  errors: number;
  firstTokenP50: number | null;
}

interface UsageModelRow extends UsageTotals {
  model: string;
  loadMs: number | null;
  lastAt: number;
}

interface UsageSpeedPoint {
  at: number;
  model: string;
  tokensPerSecond: number;
}

interface UsageLoadPoint {
  at: number;
  ramGb: number;
  vramGb: number;
  cpu: number;
  memUsed: number;
}

interface UsageCall {
  at: number;
  model: string;
  kind: string;
  source: string;
  promptTokens: number;
  completionTokens: number;
  durationMs: number | null;
  firstTokenMs: number | null;
  tokensPerSecond: number | null;
  ok: boolean;
  stopped: boolean;
  error: string | null;
}

interface UsageReport {
  from: number;
  to: number;
  bucketMs: number;
  totals: UsageTotals;
  previous: { calls: number; tokens: number };
  buckets: UsageBucket[];
  speed: UsageSpeedPoint[];
  models: UsageModelRow[];
  sources: Array<{ source: string; calls: number; tokens: number }>;
  load: UsageLoadPoint[];
  recent: UsageCall[];
}

interface UsageLive {
  at: number;
  ollama: boolean;
  models: Array<{ name: string; size: number; vram: number }>;
  cpu: number;
  memUsed: number;
}

interface DevMethods {
  "usage.report": { args: { hours: number; scope: "project" | "all" }; result: UsageReport };
  "usage.live": { args: {}; result: UsageLive };
}
