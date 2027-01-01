// Small statistics over the rows of model_calls.
interface CallRow {
  at: number;
  model: string;
  kind: string;
  source: string;
  prompt_tokens: number;
  completion_tokens: number;
  duration_ms: number | null;
  first_token_ms: number | null;
  load_ms: number | null;
  eval_ms: number | null;
  ok: number;
  aborted: number;
  error: string | null;
}

function percentile(values: number[], p: number): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))];
}

/** Generated tokens per second of one call, from Ollama's own timing. */
function speedOf(row: CallRow): number | null {
  return row.eval_ms && row.completion_tokens > 1 ? row.completion_tokens / (row.eval_ms / 1000) : null;
}

const mean = (values: number[]): number | null => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : null);
const present = (values: Array<number | null>): number[] => values.filter((v): v is number => v != null);

function totalsOf(rows: CallRow[]): UsageTotals {
  const firsts = present(rows.map((r) => r.first_token_ms));
  return {
    calls: rows.length,
    promptTokens: rows.reduce((n, r) => n + r.prompt_tokens, 0),
    completionTokens: rows.reduce((n, r) => n + r.completion_tokens, 0),
    errors: rows.filter((r) => !r.ok).length,
    stopped: rows.filter((r) => r.aborted).length,
    tokensPerSecond: mean(present(rows.map(speedOf))),
    firstTokenP50: percentile(firsts, 50),
    firstTokenP95: percentile(firsts, 95),
    durationP50: percentile(present(rows.map((r) => r.kind === "embed" ? null : r.duration_ms)), 50),
  };
}

export { percentile, speedOf, mean, present, totalsOf, type CallRow };
