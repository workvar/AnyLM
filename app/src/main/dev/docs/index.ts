// Offline docs for the exact library versions a project has installed.
import * as chroma from "../../chroma";
import { chunkText } from "../../rag";
import * as projects from "../../store";
import * as items from "../items";
import { directNode } from "../packages/node";
import { installedPython } from "../packages/python";
import type { DevContext, DevHandlers } from "../types";
import { nodeDocs } from "./node-docs";
import { pythonDocs } from "./python-docs";
import { KIND, searchDocs, stored, type StoredLibrary } from "./search";
import type { Library } from "./types";

// Embedding runs on this computer; this keeps a large library to minutes.
const MAX_PARTS = 600;

function libraries(root: string): Library[] {
  const node = directNode(root)
    .filter((p) => !p.name.startsWith("@types/"))
    .map((p): Library => ({ ...p, ecosystem: "npm", key: `npm:${p.name}@${p.version}` }));
  const python = installedPython(root)
    .filter((p) => p.direct)
    .map((p): Library => ({ ...p, ecosystem: "pypi", key: `pypi:${p.name}@${p.version}` }));
  return [...node, ...python];
}

function list({ project, root }: DevContext): LibraryDocs[] {
  const saved = new Map(stored(project.id).map((l) => [l.id, l]));
  return libraries(root).map(({ key, ecosystem, name, version }) => {
    const docs = saved.get(`${ecosystem}:${name}`);
    return { key, ecosystem, name, installed: version, indexed: docs?.version || null, parts: docs?.parts || 0 };
  });
}

/** Whether any project still uses these docs. */
function inUse(key: string): boolean {
  return projects.list().some((p) => stored(p.id).some((l) => l.key === key));
}

async function dropUnused(key: string): Promise<void> {
  if (!inUse(key)) await chroma.remove(chroma.LIBRARY_DOCS, { key });
}

async function indexLibrary({ project, progress }: DevContext, library: Library): Promise<void> {
  const { key, ecosystem, name, version, dir } = library;
  const id = `${ecosystem}:${name}`;
  const previous = items.get<StoredLibrary>(project.id, KIND, id);
  if (previous?.key === key) return;

  let parts = projects.list().flatMap((p) => stored(p.id)).find((l) => l.key === key)?.parts || 0;
  if (!parts) {
    const docs = ecosystem === "npm" ? nodeDocs(dir, name) : pythonDocs(dir);
    const records = docs
      .flatMap(({ section, text }) => chunkText(text).map((piece) => ({ section, text: piece })))
      .slice(0, MAX_PARTS)
      .map(({ section, text }, position) => ({
        id: `${key}:${position}`,
        text,
        metadata: { key, name, version, section, position },
      }));
    if (!records.length) throw new Error(`${name} has no docs in its package`);
    // Left over from an import that was interrupted.
    await chroma.remove(chroma.LIBRARY_DOCS, { key });
    try {
      await chroma.storeTexts(chroma.LIBRARY_DOCS, records, (done, total) =>
        progress("docs", `Reading ${name} ${version}`, done, total)
      );
    } catch (e) {
      await chroma.remove(chroma.LIBRARY_DOCS, { key });
      throw e;
    }
    parts = records.length;
  }
  items.save<StoredLibrary>(project.id, KIND, { key, name, version, parts }, id);
  if (previous) await dropUnused(previous.key);
}

async function indexAll(context: DevContext, keys: string[]): Promise<LibraryDocs[]> {
  const wanted = libraries(context.root).filter((l) => keys.includes(l.key));
  const problems: string[] = [];
  for (const library of wanted) {
    try {
      await indexLibrary(context, library);
    } catch (e) {
      const { message } = e as Error;
      // These affect every library, so stop at the first one.
      if (!/has no docs/.test(message)) throw e;
      problems.push(message);
    }
  }
  if (problems.length) throw new Error(problems.join("; "));
  return list(context);
}

const handlers: DevHandlers = {
  "docs.list": list,
  "docs.index": (context, { keys }) => indexAll(context, keys),
  "docs.remove": async (context, { key }) => {
    const library = stored(context.project.id).find((l) => l.id === key.replace(/(.)@[^@]*$/, "$1"));
    if (library) {
      items.remove(context.project.id, KIND, library.id);
      await dropUnused(library.key);
    }
    return list(context);
  },
  "docs.search": async ({ project }, { query }) =>
    (await searchDocs(project.id, query)).map(({ source, text }) => ({ source, text })),
};

export { handlers };
