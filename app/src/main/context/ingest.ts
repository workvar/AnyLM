// Adds a file to a project: read it, store its pieces in Chroma, and write a
// short summary for the file list.
import * as chroma from "../chroma";
import { extractFile, joinSections } from "../extract";
import type { FileKind } from "../extract/types";
import * as ollama from "../ollama";
import { chunkSections } from "./chunks";

const MAX_SUMMARY_CHARS = 8000;
const SHORT_SUMMARY_CHARS = 300;
// Embedding runs on this computer; past this a file would take many minutes.
const MAX_CHUNKS = 5000;

interface IngestRequest {
  projectId: string;
  contextId: string;
  model: string;
  name: string;
  bytes: Buffer;
  onProgress: (progress: ContextProgress) => void;
}

interface Ingested {
  kind: FileKind;
  text: string;
  summary: string;
  chunkCount: number;
  embedded: boolean;
  embedError: string | null;
}

async function summarize(model: string, name: string, content: string): Promise<string> {
  const trimmed = content.slice(0, MAX_SUMMARY_CHARS);
  const fallback = trimmed.slice(0, SHORT_SUMMARY_CHARS);
  if (!model) return fallback;
  const prompt =
    `Summarize the document titled "${name}" in 2-3 sentences for a reference index. ` +
    `Reply with the summary only.\n\n---\n${trimmed}`;
  try {
    return (await ollama.generate(model, prompt)).trim() || fallback;
  } catch {
    return fallback;
  }
}

/** Store every piece, or none: a half-indexed file would give partial answers. */
async function store(request: IngestRequest, kind: FileKind, pieces: ReturnType<typeof chunkSections>) {
  const { projectId, contextId, name, onProgress } = request;
  const records = pieces.map(({ text, section }, position) => ({
    text,
    metadata: { projectId, contextId, name, kind, section, position },
  }));
  try {
    await chroma.storeTexts(chroma.PROJECT_CONTEXT, records, (done, total) =>
      onProgress({ phase: "indexing", done, total })
    );
    return null;
  } catch (e) {
    await removeContext(projectId, contextId);
    return (e as Error).message;
  }
}

/** Throws when the file cannot be read. A file that was read but could not be
 *  indexed is still kept, with its summary and the reason in `embedError`. */
async function ingest(request: IngestRequest): Promise<Ingested> {
  const { name, bytes, model, onProgress } = request;
  onProgress({ phase: "reading" });
  const { kind, sections } = await extractFile(name, bytes, { model });
  const pieces = chunkSections(sections);
  if (pieces.length > MAX_CHUNKS) {
    throw new Error("the file is too long to index; split it into smaller files");
  }
  onProgress({ phase: "indexing", done: 0, total: pieces.length });
  const embedError = await store(request, kind, pieces);
  onProgress({ phase: "summarizing" });
  const text = joinSections(sections);
  return {
    kind,
    text,
    summary: await summarize(model, name, text),
    chunkCount: pieces.length,
    embedded: !embedError,
    embedError,
  };
}

/** Remove one file's pieces from Chroma. */
async function removeContext(projectId: string, contextId: string): Promise<boolean> {
  return chroma.remove(chroma.PROJECT_CONTEXT, { $and: [{ projectId }, { contextId }] });
}

/** Remove all of a project's pieces (on project delete). */
async function removeProject(projectId: string): Promise<boolean> {
  return chroma.remove(chroma.PROJECT_CONTEXT, { projectId });
}

export { ingest, removeContext, removeProject };
