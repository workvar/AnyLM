// What Ollama reports about an installed model, cached per model.
import { env } from "./env";

// OLLAMA_HOST is Ollama's own convention, so it still wins if the user has it
// set machine-wide; otherwise the build value from app/.env applies.
const HOST = process.env.OLLAMA_HOST || env.ollamaHost;

interface ModelInfo {
  contextLength: number | null;
  capabilities: string[];
}

const cache = new Map<string, ModelInfo>();

async function info(model: string): Promise<ModelInfo> {
  const cached = cache.get(model);
  if (cached) return cached;
  try {
    const res = await fetch(`${HOST}/api/show`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model }),
    });
    if (!res.ok) return { contextLength: null, capabilities: [] };
    const data = (await res.json()) as any;
    const details = data.model_info || {};
    const key = Object.keys(details).find((k) => k.endsWith(".context_length"));
    const found: ModelInfo = {
      contextLength: key ? details[key] : null,
      capabilities: Array.isArray(data.capabilities) ? data.capabilities : [],
    };
    cache.set(model, found);
    return found;
  } catch {
    return { contextLength: null, capabilities: [] };
  }
}

/** Forget a model, for example after it is deleted or pulled again. */
function forget(model: string): void {
  cache.delete(model);
}

export { HOST, info, forget };
export type { ModelInfo };
