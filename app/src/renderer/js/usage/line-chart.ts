// Lines over time, one per series, with a crosshair tooltip and names at the
// line ends. Used for speed, latency and load.
import { scale } from "../ml/chart-scale.js";
import { emptyPlot, svg, timeLabel, fullTime, tooltip, type Series } from "./svg.js";

export interface LinePoint {
  at: number;
  /** Value per series name; missing means no data there. */
  values: Record<string, number | null | undefined>;
}

const PAD = { left: 44, right: 88, top: 10, bottom: 24 };
const HEIGHT = 200;

export function drawLines(plot: UiElement, series: Series[], points: LinePoint[], from: number, to: number, bucketMs: number, format: (v: number) => string): void {
  const values = points.flatMap((p) => series.map((s) => p.values[s.name]).filter((v): v is number => v != null));
  if (!values.length) return emptyPlot(plot, "No data in this range yet.");
  const width = Math.max(300, plot.clientWidth || 600);
  const x = (at: number) => PAD.left + ((at - from) / (to - from || 1)) * (width - PAD.left - PAD.right);
  const y = scale(values, HEIGHT - PAD.bottom, PAD.top, true);
  const chart = svg("svg", { width, height: HEIGHT, role: "img", "aria-label": series.map((s) => s.name).join(", ") });
  for (const t of y.ticks) {
    chart.append(svg("line", { class: "us-gridline", x1: PAD.left, x2: width - PAD.right, y1: y.at(t), y2: y.at(t) }));
    chart.append(svg("text", { class: "us-axis", x: PAD.left - 6, y: y.at(t) + 4, "text-anchor": "end" }, format(t)));
  }
  // About one time label per 110px, so they never run into each other.
  const ticks = Math.max(2, Math.floor((width - PAD.left - PAD.right) / 110));
  for (let i = 0; i <= ticks; i++) {
    const at = from + ((to - from) * i) / ticks;
    chart.append(svg("text", { class: "us-axis", x: x(at), y: HEIGHT - 6, "text-anchor": i === 0 ? "start" : i === ticks ? "end" : "middle" }, timeLabel(at, bucketMs)));
  }
  const ends: Array<[string, number]> = [];
  for (const s of series) {
    const pts = points.filter((p) => p.values[s.name] != null).map((p) => [x(p.at), y.at(p.values[s.name]!)] as [number, number]);
    if (!pts.length) continue;
    // Break the line across gaps longer than two buckets.
    let d = "";
    pts.forEach(([px, py], i) => {
      const gap = i > 0 && px - pts[i - 1][0] > (2.5 * bucketMs * (width - PAD.left - PAD.right)) / (to - from);
      d += `${i === 0 || gap ? "M" : "L"}${px.toFixed(1)},${py.toFixed(1)}`;
    });
    chart.append(svg("path", { class: `us-line s${s.slot}`, d }));
    if (pts.length < 40) for (const [px, py] of pts) chart.append(svg("circle", { class: `us-dot s${s.slot}`, cx: px, cy: py, r: 4 }));
    ends.push([s.name, pts[pts.length - 1][1]]);
  }
  // Keep end names at least 13px apart.
  ends.sort((a, b) => a[1] - b[1]);
  for (let i = 1; i < ends.length; i++) if (ends[i][1] - ends[i - 1][1] < 13) ends[i][1] = ends[i - 1][1] + 13;
  for (const [name, py] of ends) chart.append(svg("text", { class: "us-end", x: width - PAD.right + 8, y: py + 4 }, name.length > 14 ? `${name.slice(0, 13)}…` : name));

  const cross = svg("line", { class: "us-cross hidden", y1: PAD.top, y2: HEIGHT - PAD.bottom });
  chart.append(cross);
  plot.replaceChildren(chart);
  const tip = tooltip(plot);
  chart.addEventListener("mousemove", (e) => {
    const px = e.clientX - chart.getBoundingClientRect().left;
    const near = points.reduce((a, b) => (Math.abs(x(b.at) - px) < Math.abs(x(a.at) - px) ? b : a));
    cross.setAttribute("x1", String(x(near.at)));
    cross.setAttribute("x2", String(x(near.at)));
    cross.classList.remove("hidden");
    const lines = series.filter((s) => near.values[s.name] != null).map((s) => [s.name, format(near.values[s.name]!), s.slot] as [string, string, number]);
    tip.show(x(near.at), width, lines, fullTime(near.at));
  });
  chart.addEventListener("mouseleave", () => {
    cross.classList.add("hidden");
    tip.hide();
  });
}
