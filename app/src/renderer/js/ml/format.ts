// How model development numbers and names are written on screen.
export const METHODS: Array<[TrainMethod, string]> = [
  ["lora", "LoRA"],
  ["qlora", "QLoRA (4-bit base)"],
  ["dora", "DoRA"],
  ["full", "Full fine-tune"],
  ["scratch", "Train from scratch"],
];

export const METHOD_HELP: Record<TrainMethod, string> = {
  lora: "Trains small adapter layers on top of the base model. Fast, light on memory, and the usual choice.",
  qlora: "LoRA on a 4-bit copy of the base model. Uses far less memory, at a small cost in quality.",
  dora: "A LoRA variant that also learns the size of each weight change. Often a little better, a little slower.",
  full: "Changes every weight of the base model. Needs much more memory and more data.",
  scratch: "Builds a small new model with the base model's tokenizer and trains it from random weights.",
};

export const QUANTS: Array<[GgufQuant, string]> = [
  ["q4_k_m", "Q4_K_M, smallest, good quality"],
  ["q5_k_m", "Q5_K_M, a little larger and better"],
  ["q8_0", "Q8_0, near full quality"],
  ["f16", "F16, full quality, largest"],
];

export const methodName = (m: TrainMethod): string => METHODS.find(([id]) => id === m)?.[1] || m;

export function bytes(n: number): string {
  if (n >= 1e9) return `${(n / 1e9).toFixed(1)} GB`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(0)} MB`;
  return `${Math.max(1, Math.round(n / 1e3))} KB`;
}

export function count(n: number): string {
  if (n >= 1e9) return `${(n / 1e9).toFixed(1)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
  return String(n);
}

export const loss = (n: number | null | undefined): string => (n == null ? "" : n.toFixed(3));

export function elapsed(from: string, to: string | null): string {
  const seconds = Math.max(0, Math.round(((to ? Date.parse(to) : Date.now()) - Date.parse(from)) / 1000));
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
  return `${Math.floor(seconds / 3600)}h ${Math.floor((seconds % 3600) / 60)}m`;
}

export const STATUS_TONE: Record<RunStatus, "ok" | "warn" | "fail" | "plain"> = {
  running: "warn",
  stopping: "warn",
  stopped: "plain",
  done: "ok",
  failed: "fail",
};

export const STATUS_TEXT: Record<RunStatus, string> = {
  running: "Training",
  stopping: "Stopping",
  stopped: "Stopped",
  done: "Finished",
  failed: "Failed",
};
