// Scores of a test run, by model and instructions.
import { node } from "../dom.js";
import { badge, shortDate, table } from "./ui.js";

function average(values: number[]): number | null {
  return values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : null;
}

function resultDetails(result: EvalResult): UiElement {
  const box = node("details", "dev-details");
  const ok = !result.error && result.passed === result.total;
  const summary = node("summary");
  summary.append(
    badge(ok ? "Passed" : result.error ? "Error" : `${result.passed} of ${result.total}`, ok ? "ok" : "fail"),
    ` ${result.caseName}, ${result.model}, ${result.variant}`
  );
  const problems = result.error ? [result.error] : result.failed;
  box.append(summary, ...problems.map((p) => node("p", "dev-notice failed", p)), node("pre", "dev-pre", result.reply));
  return box;
}

export function evalResults(run: DevItem<EvalRun>): UiElement {
  const root = node("div");
  const groups = new Map<string, EvalResult[]>();
  for (const r of run.results) {
    const key = JSON.stringify([r.model, r.variant]);
    groups.set(key, [...(groups.get(key) || []), r]);
  }
  const rows = [...groups].map(([key, results]) => {
    const [model, variant] = JSON.parse(key);
    const passed = results.reduce((sum, r) => sum + r.passed, 0);
    // A test that failed to run has no checks, but must still count against it.
    const total = results.reduce((sum, r) => sum + (r.error ? Math.max(r.total, 1) : r.total), 0);
    const seconds = average(results.map((r) => r.ms));
    const speed = average(results.map((r) => r.tokensPerSecond).filter((v): v is number => v !== null));
    return { model, variant, score: total ? passed / total : 0, passed, total, seconds, speed };
  });
  rows.sort((a, b) => b.score - a.score || (a.seconds || 0) - (b.seconds || 0));
  root.append(
    node("h3", "", `Results from ${shortDate(run.createdAt)}${run.stopped ? " (stopped early)" : ""}`),
    table(
      ["Model", "Instructions", "Score", "Average time", "Speed"],
      rows.map((r) => [
        r.model,
        r.variant,
        `${Math.round(r.score * 100)}% (${r.passed} of ${r.total} checks)`,
        `${((r.seconds || 0) / 1000).toFixed(1)} s`,
        r.speed ? `${r.speed} tokens/s` : "Not reported",
      ])
    ),
    ...run.results.map(resultDetails)
  );
  return root;
}
