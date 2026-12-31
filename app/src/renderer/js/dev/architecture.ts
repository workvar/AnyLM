// Architecture diagram: which folders import which.
import { node } from "../dom.js";
import { call } from "./call.js";
import { drawGraph } from "./graph-svg.js";
import type { Panel, Workspace } from "./panel.js";
import { button, copyText, createNotice, empty, link, row, select } from "./ui.js";

const MAX_BOXES = 60;

function toMermaid({ nodes, edges }: ArchitectureGraph): string {
  const names = new Map(nodes.map((n, i) => [n.id, `n${i}`]));
  return [
    "flowchart TD",
    ...nodes.map((n) => `  ${names.get(n.id)}["${n.id.replace(/"/g, "'")}"]`),
    ...edges.map((e) => `  ${names.get(e.from)} -->|${e.count}| ${names.get(e.to)}`),
  ].join("\n");
}

function paintDetails(host: UiElement, id: string, graph: ArchitectureGraph, workspace: Workspace): void {
  const names = (list: string[]) => list.join(", ") || "nothing";
  const files = graph.nodes.find((n) => n.id === id)!.files;
  host.replaceChildren(
    node("h3", "", id),
    node("p", "", `Imports: ${names(graph.edges.filter((e) => e.from === id).map((e) => e.to))}`),
    node("p", "", `Imported by: ${names(graph.edges.filter((e) => e.to === id).map((e) => e.from))}`),
    ...files.map((path) => link(path, () => workspace.show("files", { path })))
  );
}

async function render(body: UiElement, workspace: Workspace): Promise<void> {
  const notice = createNotice();
  const depth = select(
    "Detail",
    [1, 2, 3, 4, 5, 6].map((n) => [String(n), n === 1 ? "Top folders" : `${n} folders deep`]),
    "2"
  );
  const drawing = node("div", "dev-scroll dev-drawing");
  const details = node("div", "dev-graph-details");
  let graph: ArchitectureGraph | null = null;
  const load = async () => {
    details.innerHTML = "";
    graph = await call("architecture.graph", { depth: Number(depth.value) });
    if (!graph.nodes.length) {
      drawing.replaceChildren(empty("No JavaScript, TypeScript or Python files were found."));
    } else if (graph.nodes.length > MAX_BOXES) {
      drawing.replaceChildren(empty(`${graph.nodes.length} folders are too many to draw. Choose fewer levels.`));
    } else {
      const current = graph;
      drawing.replaceChildren(drawGraph(current, (id) => paintDetails(details, id, current, workspace)));
    }
  };
  depth.onchange = () => void load().catch((e) => notice.fail(e));
  const copy = button("Copy as Mermaid", notice, () => {
    if (graph) copyText(toMermaid(graph));
    notice.say("Copied. Paste it into a Markdown file to keep it.");
  });
  body.append(row(depth, copy), notice.root, drawing, details);
  await load();
}

export const architecturePanel: Panel = {
  id: "architecture",
  title: "Architecture",
  help: "Drawn from the imports in your JavaScript, TypeScript and Python files. Arrows point to what a folder uses.",
  render,
};
