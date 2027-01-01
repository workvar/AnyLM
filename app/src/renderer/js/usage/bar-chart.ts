// Stacked bars over time: prompt and generated tokens per bucket.
import { scale } from "../ml/chart-scale.js";
import { emptyPlot, fullTime, svg, timeLabel, tooltip, type Series } from "./svg.js";

const PAD = { left: 48, right: 12, top: 10, bottom: 24 };
const HEIGHT = 200;

/** A bar segment whose top corners are rounded by r, drawn as a path. */
function roundedTop(x: number, y: number, w: number, h: number, r: number): string {
  const k = Math.min(r, w / 2, h);
  return `M${x},${y + h}V${y + k}Q${x},${y} ${x + k},${y}H${x + w - k}Q${x + w},${y} ${x + w},${y + k}V${y + h}Z`;
}

export function drawStacked(plot: UiElement, series: Series[], rows: Array<{ at: number; values: number[] }>, bucketMs: number, format: (v: number) => string): void {
  const totals = rows.map((r) => r.values.reduce((a, b) => a + b, 0));
  if (!totals.some((t) => t > 0)) return emptyPlot(plot, "No model calls in this range yet.");
  const width = Math.max(300, plot.clientWidth || 600);
  const y = scale([0, ...totals], HEIGHT - PAD.bottom, PAD.top, true);
  const slotW = (width - PAD.left - PAD.right) / rows.length;
  const barW = Math.max(2, Math.min(28, slotW - 2));
  const chart = svg("svg", { width, height: HEIGHT, role: "img", "aria-label": "Tokens over time" });
  for (const t of y.ticks) {
    chart.append(svg("line", { class: "us-gridline", x1: PAD.left, x2: width - PAD.right, y1: y.at(t), y2: y.at(t) }));
    chart.append(svg("text", { class: "us-axis", x: PAD.left - 6, y: y.at(t) + 4, "text-anchor": "end" }, format(t)));
  }
  const every = Math.ceil(rows.length / 6);
  const hit: Array<{ x: number; row: (typeof rows)[number] }> = [];
  rows.forEach((row, i) => {
    const x = PAD.left + i * slotW + (slotW - barW) / 2;
    if (i % every === 0) chart.append(svg("text", { class: "us-axis", x: x + barW / 2, y: HEIGHT - 6, "text-anchor": "middle" }, timeLabel(row.at, bucketMs)));
    let base = y.at(0);
    const shown = row.values.map((v, s) => [v, s] as const).filter(([v]) => v > 0);
    shown.forEach(([v, s], k) => {
      const h = base - y.at(y.min + v);
      // 2px of surface between stacked segments.
      const gap = k > 0 ? 2 : 0;
      const top = base - h;
      const d = k === shown.length - 1 ? roundedTop(x, top, barW, Math.max(0, h - gap), 4) : `M${x},${top}h${barW}v${Math.max(0, h - gap)}h${-barW}Z`;
      chart.append(svg("path", { class: `us-bar s${series[s].slot}`, d }));
      base = top;
    });
    hit.push({ x: x + barW / 2, row });
  });
  plot.replaceChildren(chart);
  const tip = tooltip(plot);
  chart.addEventListener("mousemove", (e) => {
    const px = e.clientX - chart.getBoundingClientRect().left;
    const near = hit.reduce((a, b) => (Math.abs(b.x - px) < Math.abs(a.x - px) ? b : a));
    const lines = series.map((s, i) => [s.name, format(near.row.values[i]), s.slot] as [string, string, number]);
    tip.show(near.x, width, lines, fullTime(near.row.at));
  });
  chart.addEventListener("mouseleave", () => tip.hide());
}
