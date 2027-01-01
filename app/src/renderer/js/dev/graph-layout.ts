// Places a dependency graph in rows: what others depend on goes lower.
export interface Placed {
  id: string;
  files: string[];
  x: number;
  y: number;
}

export const BOX = { width: 170, height: 46 };
const GAP = { x: 28, y: 70 };
const MAX_PER_ROW = 6;
const SWEEPS = 6;

type Edges = ArchitectureGraph["edges"];

/** Edges with the ones that close a loop left out, so rows can be assigned. */
function withoutLoops(ids: string[], edges: Edges): Edges {
  const next = new Map(ids.map((id) => [id, edges.filter((e) => e.from === id)]));
  const seen = new Map<string, "open" | "done">();
  const kept: Edges = [];
  const visit = (id: string) => {
    seen.set(id, "open");
    for (const edge of next.get(id) || []) {
      if (seen.get(edge.to) === "open") continue;
      kept.push(edge);
      if (!seen.has(edge.to)) visit(edge.to);
    }
    seen.set(id, "done");
  };
  for (const id of ids) if (!seen.has(id)) visit(id);
  return kept;
}

function rowsOf(ids: string[], edges: Edges): string[][] {
  const level = new Map(ids.map((id) => [id, 0]));
  for (let pass = 0, moved = true; moved && pass < ids.length; pass++) {
    moved = false;
    for (const { from, to } of edges) {
      if (level.get(to)! > level.get(from)!) continue;
      level.set(to, level.get(from)! + 1);
      moved = true;
    }
  }
  const rows: string[][] = [];
  for (const id of ids) (rows[level.get(id)!] ||= []).push(id);
  return rows.filter(Boolean);
}

/** Reorder rows so linked boxes sit near each other. */
function untangle(rows: string[][], edges: Edges): void {
  for (let sweep = 0; sweep < SWEEPS; sweep++) {
    const place = new Map(rows.flatMap((r) => r.map((id, i): [string, number] => [id, i / r.length])));
    for (const r of rows) {
      const pull = new Map(
        r.map((id) => {
          const near = edges.filter((e) => e.from === id || e.to === id).map((e) => place.get(e.from === id ? e.to : e.from)!);
          return [id, near.length ? near.reduce((a, b) => a + b, 0) / near.length : place.get(id)!];
        })
      );
      r.sort((a, b) => pull.get(a)! - pull.get(b)!);
      r.forEach((id, i) => place.set(id, i / r.length));
    }
  }
}

export function layout(graph: ArchitectureGraph): { nodes: Placed[]; width: number; height: number } {
  const ids = graph.nodes.map((n) => n.id).sort();
  const edges = withoutLoops(ids, graph.edges);
  const rows = rowsOf(ids, edges);
  untangle(rows, edges);
  // A very wide row becomes several, so the drawing stays readable.
  const lines = rows.flatMap((r) =>
    Array.from({ length: Math.ceil(r.length / MAX_PER_ROW) }, (_, i) => r.slice(i * MAX_PER_ROW, (i + 1) * MAX_PER_ROW))
  );
  const widest = Math.max(1, ...lines.map((l) => l.length));
  const width = widest * (BOX.width + GAP.x) + GAP.x;
  const files = new Map(graph.nodes.map((n) => [n.id, n.files]));
  const nodes = lines.flatMap((line, row) => {
    const start = (width - line.length * (BOX.width + GAP.x) + GAP.x) / 2;
    return line.map((id, i) => ({
      id,
      files: files.get(id)!,
      x: start + i * (BOX.width + GAP.x),
      y: GAP.y / 2 + row * (BOX.height + GAP.y),
    }));
  });
  return { nodes, width, height: lines.length * (BOX.height + GAP.y) };
}
