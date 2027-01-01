// Deployment: to Ollama, as a bundle in the project, as a local API, or to
// Hugging Face.
import * as fs from "fs";
import * as path from "path";
import * as items from "../../dev/items";
import type { DevContext, DevHandlers } from "../../dev/types";
import { forget } from "../../model-info";
import { exportGguf, ggufFor } from "../export/gguf";
import { mergedFolder } from "../export/merge";
import { withJob } from "../jobs";
import { runScript } from "../python";
import { addDeployment, getVersion } from "../registry";
import { RUN_KIND } from "../runs/store";
import { ensureBinaries } from "../toolchain/llama";
import { card } from "./bundle-files";
import { writeBundle } from "./bundle";
import { createInOllama } from "./ollama";
import { serverState, startServer, stopServer } from "./serve";

const label = (v: MlModelVersion) => `${v.name} v${v.version}`;

async function toOllama(ctx: DevContext, a: DevMethods["ml.deploy.ollama"]["args"]) {
  const version = getVersion(ctx.project.id, a.id);
  return withJob("deploy", `Adding ${label(version)} to Ollama`, ctx.project.id, async (job) => {
    const gguf = await ggufFor(ctx, a.id, a.quant, job);
    job.update("Copying the model into Ollama");
    const name = await createInOllama({ name: a.name, file: gguf.path, system: a.system, temperature: a.temperature, contextLength: a.contextLength });
    forget(name);
    return addDeployment(ctx.project.id, a.id, { kind: "ollama", target: name });
  });
}

async function toBundle(ctx: DevContext, a: BundleOptions) {
  const version = getVersion(ctx.project.id, a.modelId);
  return withJob("deploy", `Packaging ${label(version)}`, ctx.project.id, async (job) => {
    const gguf = await ggufFor(ctx, a.modelId, a.quant, job);
    job.update("Writing the bundle");
    const run = items.get<TrainRun>(ctx.project.id, RUN_KIND, version.runId);
    const folder = writeBundle(ctx.root, { version: getVersion(ctx.project.id, a.modelId), quant: a.quant, system: a.system, temperature: a.temperature, contextLength: a.contextLength, run }, gguf.path);
    return addDeployment(ctx.project.id, a.modelId, { kind: "bundle", target: folder });
  });
}

async function toHub(ctx: DevContext, { id, repo, private: hidden }: DevMethods["ml.deploy.hub"]["args"]) {
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo.trim())) throw new Error("write the repository as owner/name");
  const version = getVersion(ctx.project.id, id);
  return withJob("deploy", `Uploading ${label(version)} to Hugging Face`, ctx.project.id, async (job) => {
    const folder = await mergedFolder(ctx.project.id, id, version, job);
    const run = items.get<TrainRun>(ctx.project.id, RUN_KIND, version.runId);
    fs.writeFileSync(path.join(folder, "README.md"), card({ name: repo.split("/")[1], version, quant: "f16", system: "", temperature: 0.7, contextLength: 4096, run }));
    job.update("Uploading");
    const script = runScript("hub_upload.py", { repo: repo.trim(), folder, private: hidden });
    job.onStop(script.stop);
    await script.done;
    return addDeployment(ctx.project.id, id, { kind: "hub", target: `https://huggingface.co/${repo.trim()}` });
  });
}

async function serve(ctx: DevContext, { id, quant, port }: DevMethods["ml.serve.start"]["args"]) {
  const version = getVersion(ctx.project.id, id);
  const gguf = version.exports.find((x) => x.quant === quant && fs.existsSync(x.path)) || (await exportGguf(ctx, id, quant));
  const { server } = await withJob("deploy", "Getting llama.cpp", ctx.project.id, (job) => ensureBinaries((t) => job.update(t)));
  const state = await startServer(server, gguf.path, id, port);
  addDeployment(ctx.project.id, id, { kind: "server", target: state.address });
  return state;
}

const handlers: DevHandlers = {
  "ml.export": async (ctx, { id, quant }) => {
    await exportGguf(ctx, id, quant);
    return getVersion(ctx.project.id, id);
  },
  "ml.deploy.ollama": (ctx, args) => toOllama(ctx, args),
  "ml.deploy.bundle": (ctx, args) => toBundle(ctx, args),
  "ml.deploy.hub": (ctx, args) => toHub(ctx, args),
  "ml.serve.start": (ctx, args) => serve(ctx, args),
  "ml.serve.stop": () => stopServer(),
  "ml.serve.state": () => serverState(),
};

export { handlers, stopServer };
