// What a turn draws on besides the conversation itself: project files, shared
// project memory, the knowledge graph, and the general knowledge base.
import * as context from "../context";
import { docsBlock, searchDocs } from "../dev/docs/search";
import * as graph from "../graph";
import * as memory from "../memory";
import * as vectorstore from "../vectorstore";

interface Knowledge {
  blocks: string[];
  /** Names of the reference files used, for the Context panel. */
  sources: string[];
  memory: boolean;
  graph: boolean;
  general: number;
}

const GENERAL_IN_PROJECT = 3;
const GENERAL_STANDALONE = 4;

function formatGeneral(items: RetrievedChunk[]): string {
  const body = items.map((r, i) => `[G${i + 1}] ${r.text}`).join("\n\n");
  return `Relevant excerpts from your general knowledge base (use when helpful):\n\n${body}`;
}

async function addGeneral(found: Knowledge, query: string, limit: number): Promise<void> {
  const items = await vectorstore.search(query, limit);
  if (!items.length) return;
  found.blocks.push(formatGeneral(items));
  found.general = items.length;
}

async function gather(
  project: Project | null,
  threadId: string | null,
  query: string
): Promise<Knowledge> {
  const found: Knowledge = { blocks: [], sources: [], memory: false, graph: false, general: 0 };
  if (!project) {
    if (query) await addGeneral(found, query, GENERAL_STANDALONE);
    return found;
  }

  // Passages that match the question, else the stored file summaries.
  const retrieved = query ? await context.retrieve(project, query) : [];
  const base = retrieved.length
    ? context.buildSystemPrompt(project, retrieved)
    : context.buildSummaryPrompt(project);
  if (base) found.blocks.push(base);
  const used = retrieved.length ? retrieved : project.contexts || [];
  found.sources = [...new Set(used.map((s) => s.name))];
  if (!query) return found;

  const docs = await searchDocs(project.id, query);
  if (docs.length) found.blocks.push(docsBlock(docs));
  found.sources.push(...new Set(docs.map((d) => d.library)));

  const recalled = await memory.recall({ projectId: project.id, threadId, query });
  if (recalled) found.blocks.push(recalled);
  found.memory = !!recalled;

  const facts = graph.recall({ projectId: project.id, query });
  if (facts) found.blocks.push(facts);
  found.graph = !!facts;

  if (project.importGeneral) await addGeneral(found, query, GENERAL_IN_PROJECT);
  return found;
}

export { gather };
export type { Knowledge };
