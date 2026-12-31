// ChromaDB-backed vector store: the single context/memory backend.
//
// Chroma runs as a local server (like Ollama); we connect over HTTP. Embeddings
// are computed by the local Ollama embed model and passed in precomputed, so
// Chroma is used purely for storage + cosine similarity search. Reads and
// addTexts fail soft: if the server is unreachable they return nothing, so the
// app keeps working without Chroma. storeTexts reports why it failed, for
// imports the user is waiting on.
import * as ollama from "./ollama";
import { EMBED_MODEL } from "./embed";
import {
  GENERAL,
  LIBRARY_DOCS,
  ORG_SHARED,
  PROJECT_CONTEXT,
  PROJECT_MEMORY,
  clientFor,
  dropCached,
  getClient,
  getCollection,
  readableCollections,
  resolveName,
} from "./chroma-client";

// Texts embedded and stored per request.
const BATCH = 32;

interface TextRecord {
  id?: string;
  text: string;
  metadata?: Record<string, unknown>;
}

function newId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

/** Embed `texts` with the local embedding model, explaining a missing one. */
async function embed(texts: string[]): Promise<number[][]> {
  try {
    return await ollama.embed(EMBED_MODEL, texts);
  } catch (e) {
    const message = (e as Error).message;
    if (/responded 404/.test(message)) {
      throw new Error(`the search model ${EMBED_MODEL} is not installed in Ollama`);
    }
    if (/fetch failed/.test(message)) throw new Error("Ollama is not running");
    throw e;
  }
}

/** Embed and store every text, or throw with the reason. */
async function storeTexts(
  name: string,
  docs: TextRecord[],
  onProgress: (done: number, total: number) => void = () => {}
): Promise<number> {
  const list = (docs || []).filter((d) => d && d.text && d.text.trim());
  if (!list.length) return 0;
  const col = await getCollection(name);
  if (!col) throw new Error("the Chroma memory server is not running");
  for (let start = 0; start < list.length; start += BATCH) {
    const batch = list.slice(start, start + BATCH);
    const embeddings = await embed(batch.map((d) => d.text));
    if (embeddings.length !== batch.length) throw new Error("the search model returned no vectors");
    await col.add({
      ids: batch.map((d) => d.id || newId()),
      embeddings,
      documents: batch.map((d) => d.text),
      metadatas: batch.map((d) => d.metadata || {}),
    });
    onProgress(start + batch.length, list.length);
  }
  return list.length;
}

/** storeTexts for background writes: logs a failure and returns 0. */
async function addTexts(name: string, docs: TextRecord[]): Promise<number> {
  if (!resolveName(name)) return 0;
  try {
    return await storeTexts(name, docs);
  } catch (e) {
    console.warn(`[chroma] add to "${name}" failed: ${(e as Error).message}`);
    return 0;
  }
}

async function queryCollection(
  col: any,
  vector: number[],
  topK: number,
  where?: Record<string, unknown>
): Promise<ChromaRecord[]> {
  const res = await col.query({
    queryEmbeddings: [vector],
    nResults: topK,
    where,
    include: ["documents", "metadatas", "distances"],
  });
  const docs = res.documents?.[0] || [];
  const metas = res.metadatas?.[0] || [];
  const dists = res.distances?.[0] || [];
  return docs
    .map((text: string, i: number) => ({
      text,
      metadata: metas[i] || {},
      // cosine distance in [0,2] -> similarity in [-1,1]
      score: dists[i] == null ? 0 : 1 - dists[i],
    }))
    .filter((r: ChromaRecord) => r.text);
}

// Query by text. Returns [{ text, metadata, score }] best-first (cosine sim).
async function queryText(
  name: string,
  query: string,
  topK = 4,
  where?: Record<string, unknown>
): Promise<ChromaRecord[]> {
  if (!query || !query.trim()) return [];
  try {
    const cols = await readableCollections(name);
    if (!cols.length) return [];
    const [vector] = await embed([query]);
    if (!vector) return [];
    const found = await Promise.all(cols.map((col) => queryCollection(col, vector, topK, where)));
    return found.flat().sort((a, b) => b.score - a.score).slice(0, topK);
  } catch (e) {
    console.warn(`[chroma] query "${name}" failed: ${(e as Error).message}`);
    return [];
  }
}

// Delete records matching a metadata filter.
async function remove(name: string, where?: Record<string, unknown>): Promise<boolean> {
  if (!where) return false;
  const cols = await readableCollections(name);
  try {
    for (const col of cols) await col.delete({ where });
    return cols.length > 0;
  } catch (e) {
    console.warn(`[chroma] delete from "${name}" failed: ${(e as Error).message}`);
    return false;
  }
}

// Drop an entire collection (used for "clear knowledge").
async function clearCollection(logicalName: string): Promise<boolean> {
  const name = resolveName(logicalName);
  if (!name) return false;
  const c = clientFor(logicalName);
  if (!c) return false;
  try {
    await c.deleteCollection({ name });
    dropCached(name);
    return true;
  } catch (e) {
    console.warn(`[chroma] clear "${name}" failed: ${e.message}`);
    return false;
  }
}

// Count records, optionally matching a filter.
async function count(name: string, where?: Record<string, unknown>): Promise<number> {
  const col = await getCollection(name);
  if (!col) return 0;
  try {
    if (!where) return await col.count();
    const got = await col.get({ where, include: [] });
    return (got.ids || []).length;
  } catch {
    return 0;
  }
}

// Is the Chroma server reachable?
async function available(): Promise<boolean> {
  const c = getClient();
  if (!c) return false;
  try {
    await c.heartbeat();
    return true;
  } catch {
    return false;
  }
}

export { GENERAL, PROJECT_CONTEXT, PROJECT_MEMORY, LIBRARY_DOCS, ORG_SHARED, addTexts, storeTexts, queryText, remove, clearCollection, count, available, newId };

