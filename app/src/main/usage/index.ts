// Model usage: every Ollama call the app makes, and Ollama's memory load.
import type { DevHandlers } from "../dev/types";
import { report } from "./report";
import { liveLoad, startSampler, stopSampler } from "./sampler";

const handlers: DevHandlers = {
  "usage.report": ({ project }, { hours, scope }) => report(scope === "all" ? null : project.id, hours),
  "usage.live": async () => {
    const live = await liveLoad();
    return { ...live, ollama: live.models.length > 0 || (await ping()) };
  },
};

async function ping(): Promise<boolean> {
  const { HOST } = await import("../model-info");
  return fetch(`${HOST}/api/version`, { signal: AbortSignal.timeout(2000) }).then((r) => r.ok, () => false);
}

/** Calls that work with no project open. */
const WITHOUT_PROJECT: DevMethod[] = ["usage.live"];

export { handlers, startSampler, stopSampler, WITHOUT_PROJECT };
