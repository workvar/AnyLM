// Draws a placed graph as SVG, with the links of the chosen box highlighted.
import { BOX, layout, type Placed } from "./graph-layout.js";

const SVG = "http://www.w3.org/2000/svg";
const MAX_LABEL = 22;

function shape(tag: string, attributes: Record<string, string | number>, text = ""): SVGElement {
  const e = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attributes)) e.setAttribute(name, String(value));
  if (text) e.textContent = text;
  return e;
}

/** The end of a path says the most, so long ones lose their start. */
function short(label: string): string {
  return label.length > MAX_LABEL ? `…${label.slice(1 - MAX_LABEL)}` : label;
}

function edgePath(from: Placed, to: Placed): string {
  const down = to.y >= from.y;
  const x1 = from.x + BOX.width / 2;
  const x2 = to.x + BOX.width / 2;
  const y1 = down ? from.y + BOX.height : from.y;
  const y2 = down ? to.y : to.y + BOX.height;
  const middle = from.y === to.y ? y1 + 50 : (y1 + y2) / 2;
  return `M${x1},${y1} C${x1},${middle} ${x2},${middle} ${x2},${y2}`;
}

export function drawGraph(graph: ArchitectureGraph, onSelect: (id: string) => void): SVGElement {
  const { nodes, width, height } = layout(graph);
  const svg = shape("svg", { viewBox: `0 0 ${width} ${height}`, width, height, class: "dev-graph", role: "group" });
  svg.setAttribute("aria-label", "Folders and the folders they import");
  const defs = shape("defs", {});
  const marker = shape("marker", { id: "dev-arrow", viewBox: "0 0 8 8", refX: 7, refY: 4, markerWidth: 9, markerHeight: 9, markerUnits: "userSpaceOnUse", orient: "auto" });
  marker.appendChild(shape("path", { d: "M0,0 L8,4 L0,8 z" }));
  defs.appendChild(marker);
  svg.appendChild(defs);

  const byId = new Map(nodes.map((n) => [n.id, n]));
  const lines = graph.edges.map((edge) => {
    const line = shape("path", {
      d: edgePath(byId.get(edge.from)!, byId.get(edge.to)!),
      class: "edge",
      "stroke-width": Math.min(1 + Math.log2(edge.count), 5),
      "marker-end": "url(#dev-arrow)",
    });
    line.appendChild(shape("title", {}, `${edge.from} imports ${edge.to} in ${edge.count} places`));
    svg.appendChild(line);
    return { edge, line };
  });
  const boxes = nodes.map((n) => {
    const g = shape("g", { class: "box", tabindex: 0, role: "button", transform: `translate(${n.x},${n.y})` });
    g.append(
      shape("title", {}, n.id),
      shape("rect", { width: BOX.width, height: BOX.height, rx: 8 }),
      shape("text", { x: BOX.width / 2, y: 20 }, short(n.id)),
      shape("text", { x: BOX.width / 2, y: 36, class: "count" }, `${n.files.length} ${n.files.length === 1 ? "file" : "files"}`)
    );
    const choose = () => {
      for (const { edge, line } of lines) line.classList.toggle("lit", edge.from === n.id || edge.to === n.id);
      for (const box of boxes) box.g.classList.toggle("lit", box.id === n.id);
      svg.classList.add("chosen");
      onSelect(n.id);
    };
    g.addEventListener("click", choose);
    g.addEventListener("keydown", (e) => {
      if ((e as KeyboardEvent).key === "Enter") choose();
    });
    svg.appendChild(g);
    return { id: n.id, g };
  });
  return svg;
}
