// Connection to the Chroma server and the collections on it: naming, account
// scoping, and cached handles. Reads and writes are in chroma.ts.
import * as settings from "./settings";
import * as identity from "./identity";

let ChromaClient: any = null;
try {
  ({ ChromaClient } = require("chromadb"));
} catch {
  ChromaClient = null; // dependency missing; stay soft.
}

// Logical collection names. Each is scoped per signed-in user at runtime, so
// every account keeps a private knowledge base on the same Chroma server.
const GENERAL = "anylm_general";
const PROJECT_CONTEXT = "anylm_project_context";
const PROJECT_MEMORY = "anylm_project_memory";
const LIBRARY_DOCS = "anylm_library_docs";
// Sentinel for the organization's shared knowledge base (one per org).
const ORG_SHARED = "@org_shared";
const PROJECT_SCOPED = new Set([PROJECT_CONTEXT, PROJECT_MEMORY, LIBRARY_DOCS]);

// Chroma collection names allow [a-zA-Z0-9._-], 3-63 chars.
function slug(v: unknown): string {
  return String(v || "").replace(/[^a-zA-Z0-9._-]/g, "").slice(0, 30);
}

// Resolve a logical name to the physical, identity-scoped collection.
// Returns null for ORG_SHARED when the user has no organization.
function resolveName(name: string): string | null {
  const who = identity.get();
  if (name === ORG_SHARED) {
    return who.orgId ? `anylm_org_${slug(who.orgId)}` : null;
  }
  return who.userId ? `${name}_u_${slug(who.userId)}` : name;
}

let client: any = null;
const remoteClients = new Map(); // url -> ChromaClient (org remote endpoints)
const collections = new Map(); // cacheKey -> Collection handle

function getClient() {
  if (client) return client;
  if (!ChromaClient) return null;
  const s = settings.read();
  try {
    client = new ChromaClient({
      host: s.chromaHost || "localhost",
      port: s.chromaPort || 8000,
      ssl: !!s.chromaSsl,
    });
  } catch {
    client = null;
  }
  return client;
}

// "https://chroma.acme.com:9000" -> { host, port, ssl } (null when invalid).
function parseChromaUrl(url: string): { host: string; port: number; ssl: boolean } | null {
  try {
    const u = new URL(url);
    const ssl = u.protocol === "https:";
    return { host: u.hostname, port: Number(u.port) || (ssl ? 443 : 8000), ssl };
  } catch {
    return null;
  }
}

// The org's shared collection can live on a remote Chroma server, set by org
// admins, so every member syncs to one central memory. Everything else stays
// on the local server.
function clientFor(logicalName: string): any {
  if (logicalName === ORG_SHARED) {
    const url = identity.get().orgChromaUrl;
    if (url) {
      if (remoteClients.has(url)) return remoteClients.get(url);
      const cfg = parseChromaUrl(url);
      if (!cfg || !ChromaClient) return null;
      try {
        const c = new ChromaClient(cfg);
        remoteClients.set(url, c);
        return c;
      } catch {
        return null;
      }
    }
  }
  return getClient();
}

/** The collection new records are written to; null when unavailable. */
async function getCollection(logicalName: string): Promise<any> {
  const name = resolveName(logicalName);
  return name ? openCollection(logicalName, name) : null; // null: ORG_SHARED without an org
}

/**
 * Every collection that may hold records for a logical name.
 *
 * Projects belong to this computer, not to an account, but their records were
 * written under whichever account was signed in (or none). Reading all of them
 * keeps a project's files and memory available after signing in or out. Each
 * record carries its projectId, so projects never see each other's.
 */
async function readableCollections(logicalName: string): Promise<any[]> {
  if (!PROJECT_SCOPED.has(logicalName)) {
    const one = await getCollection(logicalName);
    return one ? [one] : [];
  }
  const c = getClient();
  if (!c) return [];
  try {
    const all = await c.listCollections({ limit: 1000 });
    const names = all
      .map((col: { name: string }) => col.name)
      .filter((n: string) => n === logicalName || n.startsWith(`${logicalName}_u_`));
    const opened = await Promise.all(names.map((n: string) => openCollection(logicalName, n)));
    return opened.filter(Boolean);
  } catch (e) {
    console.warn(`[chroma] listCollections failed: ${(e as Error).message}`);
    return [];
  }
}

/** Forget cached handles for a collection that was deleted. */
function dropCached(name: string): void {
  for (const key of [...collections.keys()]) {
    if (key.startsWith(`${name}@`)) collections.delete(key);
  }
}

async function openCollection(logicalName: string, name: string): Promise<any> {
  const endpoint = (logicalName === ORG_SHARED && identity.get().orgChromaUrl) || "local";
  const cacheKey = `${name}@${endpoint}`;
  if (collections.has(cacheKey)) return collections.get(cacheKey);
  const c = clientFor(logicalName);
  if (!c) return null;
  try {
    const col = await c.getOrCreateCollection({
      name,
      embeddingFunction: null, // we always pass precomputed embeddings
      configuration: { hnsw: { space: "cosine" } },
    });
    collections.set(cacheKey, col);
    return col;
  } catch (e) {
    console.warn(`[chroma] getOrCreateCollection(${name}) failed: ${e.message}`);
    return null;
  }
}

export {
  GENERAL,
  PROJECT_CONTEXT,
  PROJECT_MEMORY,
  LIBRARY_DOCS,
  ORG_SHARED,
  getClient,
  clientFor,
  resolveName,
  getCollection,
  readableCollections,
  dropCached,
};
