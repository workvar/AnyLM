// Starting, following, stopping and resuming training runs.
import * as fs from "fs";
import type { DevContext, DevHandlers } from "../../dev/types";
import { hardware } from "../hardware";
import { broadcast, claim } from "../jobs";
import { runScript, type ScriptEvent } from "../python";
import { register } from "../registry";
import { checkSettings, scriptConfig, scriptFor } from "./config";
import { appendMetric, getRun, listRuns, readMetrics, removeRun, runDir, saveRun } from "./store";

/** Runs in progress, by id, with what stops each one. */
const live = new Map<string, () => void>();

function follow(ctx: DevContext, id: string, run: TrainRun, config: object): void {
  const projectId = ctx.project.id;
  const job = claim("train", `Training ${run.settings.name}`, projectId);
  const script = runScript(scriptFor(run.backend, "train"), config, (e) => onEvent(e));
  const stop = () => {
    Object.assign(run, { status: "stopping" });
    push();
    script.stop();
  };
  live.set(id, stop);
  job.onStop(stop);
  const push = (metric?: RunMetric) => broadcast({ projectId, run: saveRun(projectId, run, id), metric });
  const onEvent = (e: ScriptEvent) => {
    if (e.event === "start") {
      Object.assign(run, { total: e.total, step: e.step, device: e.device, trainable: e.trainable, parameters: e.parameters, examples: e.examples });
      push();
    } else if (e.event === "metric" || e.event === "val") {
      const metric: RunMetric = e.event === "val"
        ? { step: e.step, valLoss: e.val_loss }
        : { step: e.step, loss: e.loss, lr: e.lr, tokensPerSecond: e.tokens_per_second, peakMemoryGb: e.peak_memory_gb };
      appendMetric(projectId, id, metric);
      run.step = Math.max(run.step, e.step);
      if (metric.loss != null) run.lastLoss = metric.loss;
      if (metric.valLoss != null) run.bestValLoss = Math.min(run.bestValLoss ?? Infinity, metric.valLoss);
      job.update(`Step ${run.step} of ${run.total}`, run.step, run.total);
      push(metric);
    } else if (e.event === "checkpoint") {
      run.checkpoints = [...run.checkpoints.filter((c) => c.step !== e.step), { step: e.step, path: e.path }];
      run.step = Math.max(run.step, e.step);
      push();
    }
  };
  script.done
    .then((events) => {
      const done = events.find((e) => e.event === "done");
      Object.assign(run, { status: done ? "done" : "stopped", output: done?.path || null, finishedAt: new Date().toISOString() });
      if (done) run.modelId = register(projectId, id, run).id;
    })
    .catch((e: Error) => Object.assign(run, { status: "failed", error: e.message, finishedAt: new Date().toISOString() }))
    .finally(() => {
      live.delete(id);
      push();
      job.finish();
    });
}

async function start(ctx: DevContext, settings: TrainSettings): Promise<DevItem<TrainRun>> {
  const hw = await hardware();
  checkSettings(settings, hw);
  const run: TrainRun = {
    settings, backend: hw.backend, status: "running", step: 0, total: settings.iters, startedAt: new Date().toISOString(),
    finishedAt: null, error: null, device: "", trainable: 0, parameters: 0, examples: 0, lastLoss: null, bestValLoss: null,
    checkpoints: [], output: null, resumedFrom: null, modelId: null,
  };
  const saved = saveRun(ctx.project.id, run);
  try {
    follow(ctx, saved.id, run, scriptConfig(ctx.project.id, ctx.root, settings, runDir(ctx.project.id, saved.id), null));
  } catch (e) {
    removeRun(ctx.project.id, saved.id);
    throw e;
  }
  return saveRun(ctx.project.id, run, saved.id);
}

async function resume(ctx: DevContext, id: string, checkpoint?: string, iters?: number): Promise<DevItem<TrainRun>> {
  const run: TrainRun = { ...getRun(ctx.project.id, id) };
  if (live.has(id)) throw new Error("this run is still training");
  const from = checkpoint || run.checkpoints[run.checkpoints.length - 1]?.path;
  if (!from || !fs.existsSync(from)) throw new Error("this run has no saved checkpoint to go on from");
  if (iters) run.settings = { ...run.settings, iters };
  if ((await hardware()).backend !== run.backend) throw new Error(`this run was trained with ${run.backend}, which this computer does not use`);
  Object.assign(run, { status: "running", error: null, finishedAt: null, total: run.settings.iters, resumedFrom: from, output: null, modelId: null });
  follow(ctx, id, run, scriptConfig(ctx.project.id, ctx.root, run.settings, runDir(ctx.project.id, id), from));
  return saveRun(ctx.project.id, run, id);
}

const handlers: DevHandlers = {
  "ml.runs.list": ({ project }) => listRuns(project.id, new Set(live.keys())),
  "ml.runs.start": (ctx, { settings }) => start(ctx, settings),
  "ml.runs.resume": (ctx, { id, checkpoint, iters }) => resume(ctx, id, checkpoint, iters),
  "ml.runs.stop": (_ctx, { id }) => {
    live.get(id)?.();
    return live.has(id);
  },
  "ml.runs.metrics": ({ project }, { id }) => readMetrics(project.id, id),
  "ml.runs.remove": ({ project }, { id }) => {
    if (live.has(id)) throw new Error("stop this run before deleting it");
    return removeRun(project.id, id);
  },
};

/** Stops every run when the app quits; each saves a checkpoint first. */
function stopAllRuns(): void {
  for (const stop of live.values()) stop();
}

export { handlers, stopAllRuns };
