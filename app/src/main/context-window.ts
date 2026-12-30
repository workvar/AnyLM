// How large a context window to ask Ollama for.
//
// Without num_ctx, Ollama picks a small window on most machines and silently
// drops the start of a long conversation. Asking for the model's full window
// is not safe either: memory use grows with it. The size therefore comes from
// the user's setting, or from this machine's memory when the setting is Auto.
//
// Every call for one model must use the same size, because Ollama reloads the
// model whenever num_ctx changes.
import * as os from "os";
import { info } from "./model-info";
import * as settings from "./settings";

const GB = 1024 ** 3;
const FALLBACK_LIMIT = 4096;

function autoSize(totalBytes: number): number {
  const gb = totalBytes / GB;
  if (gb < 12) return 8192;
  if (gb < 24) return 16_384;
  if (gb < 48) return 32_768;
  return 65_536;
}

/** Window for `model`: the setting (or Auto), capped at what the model supports. */
async function windowFor(model: string): Promise<number> {
  if (!model) return FALLBACK_LIMIT;
  const wanted = settings.read().contextWindow || autoSize(os.totalmem());
  const { contextLength } = await info(model);
  return Math.min(wanted, contextLength || FALLBACK_LIMIT);
}

export { windowFor, autoSize };
