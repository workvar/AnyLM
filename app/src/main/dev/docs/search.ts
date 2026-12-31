// Finds passages in the stored docs of a project's libraries.
import * as chroma from "../../chroma";
import * as items from "../items";

const KIND = "library";
const TOP_K = 4;
const MIN_SCORE = 0.4;

interface StoredLibrary {
  key: string;
  name: string;
  version: string;
  parts: number;
}

interface DocPassage {
  /** For example "zod 4.1.0, README.md". */
  source: string;
  library: string;
  text: string;
}

function stored(projectId: string): items.Stored<StoredLibrary>[] {
  return items.list<StoredLibrary>(projectId, KIND);
}

async function searchDocs(projectId: string, query: string, library = ""): Promise<DocPassage[]> {
  const wanted = library.trim().toLowerCase();
  const keys = stored(projectId)
    .filter((l) => !wanted || l.name.toLowerCase() === wanted)
    .map((l) => l.key);
  if (!keys.length || !query.trim()) return [];
  const found = await chroma.queryText(chroma.LIBRARY_DOCS, query, TOP_K, { key: { $in: keys } });
  return found
    .filter((r) => r.score >= MIN_SCORE)
    .map((r) => {
      const { name, version, section } = r.metadata as Record<string, string>;
      return { source: `${name} ${version}, ${section}`, library: `${name} ${version} docs`, text: r.text };
    });
}

/** Passages as a block for the system prompt. */
function docsBlock(passages: DocPassage[]): string {
  const body = passages.map((p) => `[${p.source}]\n${p.text}`).join("\n\n");
  return (
    "Documentation for the library versions installed in this project. Prefer it over what you " +
    `remember, which may be about another version.\n\n${body}`
  );
}

export { KIND, docsBlock, searchDocs, stored };
export type { StoredLibrary };
