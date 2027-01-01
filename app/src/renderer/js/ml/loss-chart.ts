// Training and validation loss by step, drawn as SVG lines, with a crosshair
// tooltip on hover and a table view for reading exact values.
import { node } from "../dom.js";
import { table } from "../dev/ui.js";
import { scale } from "./chart-scale.js";
import { loss } from "./format.js";

const NS = "http://www.w3.org/2000/svg";
const PAD = { left: 48, right: 84, top: 12, bottom: 28 };
const HEIGHT = 240;

function svg(tag: string, attrs: Record<string, string | number>, text?: string): SVGElement {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  if (text != null) e.textContent = text;
  return e;
}

const line = (points: Array<[number, number]>) => points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join("");

export function lossChart() {
  const root = node("div", "ml-chart");
  const legend = node("div", "ml-legend");
  legend.innerHTML = '<span class="ml-key s1"></span>Training loss<span class="ml-key s2"></span>Validation loss';
  const plot = node("div", "ml-plot");
  const tip = node("div", "ml-tip hidden");
  const toggle = node("button", "dev-link", "Show as table");
  toggle.type = "button";
  const tableHost = node("div", "hidden");
  root.append(legend, plot, tableHost, toggle);
  plot.appendChild(tip);
  let metrics: RunMetric[] = [];
  let asTable = false;

  const draw = () => {
    const train = metrics.filter((m) => m.loss != null);
    const valid = metrics.filter((m) => m.valLoss != null);
    plot.querySelector("svg")?.remove();
    if (!train.length && !valid.length) {
      plot.dataset.empty = "Waiting for the first steps";
      return;
    }
    delete plot.dataset.empty;
    const width = Math.max(320, plot.clientWidth || 720);
    const steps = metrics.map((m) => m.step);
    const x = scale(steps, PAD.left, width - PAD.right, true);
    const y = scale([...train.map((m) => m.loss!), ...valid.map((m) => m.valLoss!)], HEIGHT - PAD.bottom, PAD.top, false);
    const chart = svg("svg", { width, height: HEIGHT, role: "img", "aria-label": "Loss by training step" });
    for (const t of y.ticks) {
      chart.append(svg("line", { class: "ml-grid", x1: PAD.left, x2: width - PAD.right, y1: y.at(t), y2: y.at(t) }));
      chart.append(svg("text", { class: "ml-axis", x: PAD.left - 6, y: y.at(t) + 4, "text-anchor": "end" }, String(t)));
    }
    for (const t of x.ticks) chart.append(svg("text", { class: "ml-axis", x: x.at(t), y: HEIGHT - 8, "text-anchor": "middle" }, String(t)));
    const trainPts = train.map((m) => [x.at(m.step), y.at(m.loss!)] as [number, number]);
    const validPts = valid.map((m) => [x.at(m.step), y.at(m.valLoss!)] as [number, number]);
    if (trainPts.length) chart.append(svg("path", { class: "ml-line s1", d: line(trainPts) }));
    if (validPts.length) chart.append(svg("path", { class: "ml-line s2", d: line(validPts) }));
    for (const [px, py] of validPts) chart.append(svg("circle", { class: "ml-dot s2", cx: px, cy: py, r: 4 }));
    // Names at the line ends, kept apart when they would overlap.
    const ends: Array<[string, number]> = [];
    if (trainPts.length) ends.push(["Training", trainPts[trainPts.length - 1][1]]);
    if (validPts.length) ends.push(["Validation", validPts[validPts.length - 1][1]]);
    if (ends.length === 2 && Math.abs(ends[0][1] - ends[1][1]) < 14) {
      const mid = (ends[0][1] + ends[1][1]) / 2;
      const up = ends[0][1] <= ends[1][1] ? 0 : 1;
      ends[up][1] = mid - 7;
      ends[1 - up][1] = mid + 7;
    }
    for (const [label, py] of ends) chart.append(svg("text", { class: "ml-end", x: width - PAD.right + 8, y: py + 4 }, label));
    const cross = svg("line", { class: "ml-cross hidden", y1: PAD.top, y2: HEIGHT - PAD.bottom });
    chart.append(cross);
    chart.addEventListener("mousemove", (e) => {
      const box = chart.getBoundingClientRect();
      const px = e.clientX - box.left;
      const near = metrics.reduce((a, b) => (Math.abs(x.at(b.step) - px) < Math.abs(x.at(a.step) - px) ? b : a));
      const at = metrics.filter((m) => m.step === near.step);
      const trainAt = at.find((m) => m.loss != null);
      const validAt = at.find((m) => m.valLoss != null);
      cross.setAttribute("x1", String(x.at(near.step)));
      cross.setAttribute("x2", String(x.at(near.step)));
      cross.classList.remove("hidden");
      tip.replaceChildren(node("strong", "", `Step ${near.step}`));
      if (trainAt) tip.append(node("div", "", `Training ${loss(trainAt.loss)}`));
      if (validAt) tip.append(node("div", "", `Validation ${loss(validAt.valLoss)}`));
      tip.classList.remove("hidden");
      tip.style.left = `${Math.min(x.at(near.step) + 12, width - 150)}px`;
    });
    chart.addEventListener("mouseleave", () => {
      cross.classList.add("hidden");
      tip.classList.add("hidden");
    });
    plot.prepend(chart);
  };

  const paintTable = () => {
    const rows = metrics.map((m) => [String(m.step), loss(m.loss), loss(m.valLoss), m.lr != null ? m.lr.toExponential(2) : "", m.tokensPerSecond ? Math.round(m.tokensPerSecond).toLocaleString() : ""]);
    tableHost.replaceChildren(table(["Step", "Training loss", "Validation loss", "Learning rate", "Tokens per second"], rows));
  };
  toggle.onclick = () => {
    asTable = !asTable;
    toggle.textContent = asTable ? "Show as chart" : "Show as table";
    plot.classList.toggle("hidden", asTable);
    legend.classList.toggle("hidden", asTable);
    tableHost.classList.toggle("hidden", !asTable);
    if (asTable) paintTable();
    else draw();
  };
  const paint = () => (asTable ? paintTable() : draw());
  const resize = new ResizeObserver(() => !asTable && draw());
  resize.observe(plot);
  return {
    root,
    set(all: RunMetric[]) {
      metrics = [...all].sort((a, b) => a.step - b.step);
      paint();
    },
    add(metric: RunMetric) {
      metrics.push(metric);
      paint();
    },
    stop: () => resize.disconnect(),
  };
}
