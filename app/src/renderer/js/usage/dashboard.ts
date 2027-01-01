// The model usage dashboard of a project: filters, headline numbers, charts
// and tables. Refreshes itself every 30 seconds while open.
import { node } from "../dom.js";
import { call } from "../dev/call.js";
import type { Panel } from "../dev/panel.js";
import { createNotice } from "../dev/ui.js";
import { CHARTS, type Drawn } from "./charts.js";
import { kpis } from "./kpis.js";
import { liveStrip } from "./live.js";
import { modelTable, recentTable, sourceTable } from "./tables.js";

const RANGES: Array<[number, string]> = [[1, "1 hour"], [24, "24 hours"], [168, "7 days"], [720, "30 days"]];
const SCOPES: Array<["project" | "all", string]> = [["project", "This project"], ["all", "All projects"]];

/** A row of buttons where one is chosen, like a segmented switch. */
function segmented<T>(label: string, options: Array<[T, string]>, value: T, onPick: (v: T) => void): UiElement {
  const group = node("div", "us-seg");
  group.setAttribute("role", "radiogroup");
  group.setAttribute("aria-label", label);
  for (const [v, text] of options) {
    const b = node("button", v === value ? "on" : "", text);
    b.type = "button";
    b.setAttribute("role", "radio");
    b.setAttribute("aria-checked", String(v === value));
    b.onclick = () => {
      for (const other of group.children) {
        other.classList.remove("on");
        other.setAttribute("aria-checked", "false");
      }
      b.classList.add("on");
      b.setAttribute("aria-checked", "true");
      onPick(v);
    };
    group.appendChild(b);
  }
  return group;
}

async function render(body: UiElement): Promise<() => void> {
  let hours = 24;
  let scope: "project" | "all" = "project";
  const notice = createNotice();
  const content = node("div", "us-content");
  const live = liveStrip();
  const filters = node("div", "us-filters");
  let drawn: Drawn[] = [];

  const paint = async () => {
    const r = await call("usage.report", { hours, scope });
    drawn = CHARTS.map((make) => make(r));
    const grid = node("div", "us-grid");
    grid.append(...drawn.map((d) => d.root));
    content.replaceChildren(kpis(r), grid, modelTable(r), sourceTable(r), recentTable(r));
    for (const d of drawn) d.redraw();
  };
  const repaint = () => void paint().catch((e) => notice.fail(e));
  filters.append(
    segmented("Time range", RANGES, hours, (v) => ((hours = v), repaint())),
    segmented("Which calls", SCOPES, scope, (v) => ((scope = v), repaint())),
    node("span", "us-filter-note", "Recorded by AnyLM on this computer. Nothing leaves it.")
  );
  body.append(live.root, filters, notice.root, content);
  await paint();
  const timer = setInterval(repaint, 30_000);
  const resize = new ResizeObserver(() => drawn.forEach((d) => d.redraw()));
  resize.observe(content);
  return () => {
    clearInterval(timer);
    resize.disconnect();
    live.stop();
  };
}

export const usagePanel: Panel = {
  id: "usage",
  title: "Model usage",
  help: "Tokens, speed, latency and load of the models this project uses, over time.",
  className: "ml-panel us-panel",
  render,
};
