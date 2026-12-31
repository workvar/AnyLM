// How the project's folders depend on each other, from its imports.
import type { DevHandlers } from "../types";
import { listFiles, readText } from "../folder";
import { isSource, jsImports, PY, pyImports } from "./imports";
import { aliasReader, resolveJs, resolvePy } from "./resolve";

const MAX_DEPTH = 6;

/** The folder a file belongs to, cut to `depth` levels. */
function groupOf(file: string, depth: number): string {
  const folders = file.split("/").slice(0, -1);
  return folders.slice(0, depth).join("/") || "(top level)";
}

async function buildGraph(root: string, requested: number): Promise<ArchitectureGraph> {
  const depth = Math.min(Math.max(Math.round(requested) || 2, 1), MAX_DEPTH);
  const files = await listFiles(root);
  const known = new Set(files);
  const aliasesFor = aliasReader(root, known);
  const groups = new Map<string, string[]>();
  const links = new Map<string, number>();
  let external = 0;

  for (const file of files.filter(isSource)) {
    const group = groupOf(file, depth);
    groups.set(group, [...(groups.get(group) || []), file]);
    const code = readText(root, file);
    if (!code) continue;
    const python = PY.test(file);
    const targets = new Set<string>();
    for (const spec of python ? pyImports(code) : jsImports(code)) {
      const target = python ? resolvePy(known, file, spec) : resolveJs(known, aliasesFor(file), file, spec);
      if (target) targets.add(target);
      else external++;
    }
    for (const target of targets) {
      const to = groupOf(target, depth);
      if (!isSource(target) || to === group) continue;
      const key = `${group}\0${to}`;
      links.set(key, (links.get(key) || 0) + 1);
    }
  }
  return {
    nodes: [...groups].map(([id, list]) => ({ id, files: list })),
    edges: [...links].map(([key, count]) => {
      const [from, to] = key.split("\0");
      return { from, to, count };
    }),
    external,
  };
}

const handlers: DevHandlers = { "architecture.graph": ({ root }, { depth }) => buildGraph(root, depth) };

export { handlers };
