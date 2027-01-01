// Shared pieces of the dashboard charts: SVG elements, time labels, frames.
import { node } from "../dom.js";
import { table } from "../dev/ui.js";

const NS = "http://www.w3.org/2000/svg";

export function svg(tag: string, attrs: Record<string, string | number>, text?: string): SVGElement {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  if (text != null) e.textContent = text;
  return e;
}

/** "14:00" within a day's buckets, "Jan 3" for daily ones. */
export function timeLabel(at: number, bucketMs: number): string {
  const d = new Date(at);
  return bucketMs >= 86_400_000
    ? d.toLocaleDateString([], { month: "short", day: "numeric" })
    : d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export function fullTime(at: number): string {
  return new Date(at).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

export interface Series {
  name: string;
  /** 1 to 4: the categorical colour slot, fixed per entity. */
  slot: number;
}

/**
 * A card with a title, a legend, the chart, and a switch to a table of the
 * same numbers. `draw` fills the plot; `rows` gives the table.
 */
export function chartCard(title: string, series: Series[], unit: string) {
  const root = node("section", "us-card us-chart");
  const head = node("header", "us-card-head");
  head.append(node("h3", "", title), node("span", "us-unit", unit));
  const legend = node("div", "us-legend");
  if (series.length > 1) {
    for (const s of series) {
      const item = node("span", "us-key");
      item.append(node("i", `sw s${s.slot}`), s.name);
      legend.appendChild(item);
    }
  }
  const plot = node("div", "us-plot");
  const tableHost = node("div", "hidden");
  const toggle = node("button", "us-toggle", "Table");
  toggle.type = "button";
  toggle.setAttribute("aria-pressed", "false");
  head.appendChild(toggle);
  root.append(head, legend, plot, tableHost);
  return {
    root,
    plot,
    /** Call with the table's headings and rows once the data is known. */
    setTable(headings: string[], rows: string[][]) {
      tableHost.replaceChildren(table(headings, rows));
      toggle.onclick = () => {
        const on = tableHost.classList.toggle("hidden") === false;
        toggle.setAttribute("aria-pressed", String(on));
        plot.classList.toggle("hidden", on);
        legend.classList.toggle("hidden", on);
      };
    },
  };
}

/** A tooltip that follows the pointer inside a plot. */
export function tooltip(plot: UiElement) {
  const tip = node("div", "us-tip hidden");
  plot.appendChild(tip);
  return {
    show(x: number, width: number, lines: Array<[string, string, number?]>, title: string) {
      tip.replaceChildren(node("strong", "", title));
      for (const [label, value, slot] of lines) {
        const row = node("div", "us-tip-row");
        if (slot) row.append(node("i", `sw s${slot}`));
        row.append(node("span", "", label), node("b", "", value));
        tip.appendChild(row);
      }
      tip.classList.remove("hidden");
      tip.style.left = `${Math.max(0, Math.min(x + 12, width - 180))}px`;
    },
    hide: () => tip.classList.add("hidden"),
  };
}

export function emptyPlot(plot: UiElement, text: string): void {
  plot.replaceChildren(node("p", "us-empty", text));
}
