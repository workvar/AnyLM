// The headline numbers above the charts.
import { node } from "../dom.js";
import { change, compact, duration, speed } from "./format.js";

function tile(label: string, value: string, note: string, tone = ""): UiElement {
  const t = node("div", `us-kpi ${tone}`.trim());
  t.append(node("span", "us-kpi-label", label), node("strong", `us-kpi-value${value ? "" : " none"}`, value || "None yet"), node("span", "us-kpi-note", note));
  return t;
}

export function kpis(r: UsageReport): UiElement {
  const t = r.totals;
  const tokens = t.promptTokens + t.completionTokens;
  const row = node("div", "us-kpis");
  const vs = (now: number, before: number) => {
    const c = change(now, before);
    if (c === "new") return "none in the range before";
    return c ? `${c} on the range before` : "nothing before to compare";
  };
  row.append(
    tile("Tokens", compact(tokens), vs(tokens, r.previous.tokens)),
    tile("Model calls", compact(t.calls), vs(t.calls, r.previous.calls)),
    tile("Generation speed", speed(t.tokensPerSecond), "average while writing"),
    tile("Time to first token", duration(t.firstTokenP50), t.firstTokenP95 != null ? `95% within ${duration(t.firstTokenP95)}` : "median"),
    tile("Errors", String(t.errors), t.calls ? `${((t.errors / t.calls) * 100).toFixed(1)}% of calls, ${t.stopped} stopped` : "", t.errors ? "bad" : "")
  );
  return row;
}
