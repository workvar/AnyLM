// How usage numbers are written.
export function compact(n: number): string {
  if (n >= 1e9) return `${(n / 1e9).toFixed(1)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e4) return `${Math.round(n / 1e3)}K`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
  return String(Math.round(n));
}

export function duration(ms: number | null | undefined): string {
  if (ms == null) return "";
  if (ms < 1000) return `${Math.round(ms)} ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(ms < 10_000 ? 1 : 0)} s`;
  return `${Math.floor(ms / 60_000)}m ${Math.round((ms % 60_000) / 1000)}s`;
}

export const speed = (tps: number | null | undefined): string => (tps == null ? "" : `${tps.toFixed(tps < 10 ? 1 : 0)} tok/s`);
export const gb = (n: number): string => `${n.toFixed(n < 10 ? 1 : 0)} GB`;
export const pct = (n: number): string => `${Math.round(n)}%`;

/** "+12%" against the previous range, or "" when there is nothing to compare. */
export function change(now: number, before: number): string {
  if (!before) return now ? "new" : "";
  const diff = ((now - before) / before) * 100;
  return `${diff >= 0 ? "+" : ""}${diff.toFixed(0)}%`;
}
