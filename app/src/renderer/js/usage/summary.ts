// The usage strip on the project's studio overview: last 24 hours at a glance.
import { node } from "../dom.js";
import { call } from "../dev/call.js";
import type { Workspace } from "../dev/panel.js";
import { drawStacked } from "./bar-chart.js";
import { compact } from "./format.js";
import { kpis } from "./kpis.js";

export async function usageSummary(workspace: Workspace): Promise<UiElement> {
  const root = node("section", "us-summary");
  const r = await call("usage.report", { hours: 24, scope: "project" });
  const head = node("header", "us-card-head");
  const open = node("button", "us-toggle", "Open dashboard");
  open.type = "button";
  open.onclick = () => workspace.show("usage");
  head.append(node("h3", "", "Model usage, last 24 hours"), open);
  const plot = node("div", "us-plot us-plot-small");
  if (!r.totals.calls) {
    root.append(head, node("p", "dev-muted", "No model calls in this project in the last 24 hours. Chats, Dev tools and the studio are counted as they run."));
    return root;
  }
  root.append(head, kpis(r), plot);
  const series = [{ name: "Prompt", slot: 1 }, { name: "Generated", slot: 2 }];
  requestAnimationFrame(() => drawStacked(plot, series, r.buckets.map((b) => ({ at: b.at, values: [b.promptTokens, b.completionTokens] })), r.bucketMs, compact));
  return root;
}
