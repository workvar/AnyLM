// Model setup: what this computer has, what is installed, and installing it.
import type { DevHandlers } from "../dev/types";
import { hardware } from "./hardware";
import { cancel, currentJob, withJob } from "./jobs";
import { addFolder, downloadModel, fit, list } from "./models";
import { hfToken, setHfToken } from "./settings";
import { ensureExport, ensureTraining, exportReady, pythonVersion, trainingReady } from "./toolchain/env";
import { binariesReady, ensureConverter } from "./toolchain/llama";

async function setup(): Promise<MlSetup> {
  return {
    hardware: await hardware(),
    tools: { python: pythonVersion(), training: await trainingReady(), exportTools: exportReady(), llamaCpp: binariesReady() },
    hfToken: !!hfToken(),
    job: currentJob(),
  };
}

async function install(projectId: string | null, withExport: boolean): Promise<MlSetup> {
  await withJob("setup", "Installing training tools", projectId, async (job) => {
    const step = (text: string) => job.update(text.length > 160 ? `${text.slice(0, 160)}…` : text);
    await ensureTraining(step, job.onStop);
    if (withExport) {
      const { ggufPy } = await ensureConverter(step);
      await ensureExport(ggufPy, step, job.onStop);
    }
  });
  return setup();
}

const handlers: DevHandlers = {
  "ml.setup": () => setup(),
  "ml.install": (ctx, { exportTools }) => install(ctx?.project.id || null, !!exportTools),
  "ml.token": (_ctx, { token }) => {
    setHfToken(token);
    return !!hfToken();
  },
  "ml.cancel": () => cancel(),
  "ml.models": () => list(),
  "ml.models.download": (ctx, { id }) => downloadModel(id, ctx?.project.id || null),
  "ml.models.addFolder": () => addFolder(),
  "ml.models.fit": (_ctx, { base, method }) => fit(base, method),
};

/** Calls that work before any project is open. */
const WITHOUT_PROJECT: DevMethod[] = [
  "ml.setup", "ml.install", "ml.token", "ml.cancel", "ml.models", "ml.models.download", "ml.models.addFolder", "ml.models.fit", "ml.serve.state", "ml.serve.stop",
];

export { handlers, WITHOUT_PROJECT };
