// Compares a trained model with its base model on the dataset's test split,
// and lets you try it with your own prompt before exporting it.
import type { DevContext, DevHandlers } from "../dev/types";
import { datasetFolder, findDataset } from "./datasets";
import { broadcast, withJob } from "./jobs";
import { pathOf } from "./models";
import { runScript } from "./python";
import { change, getVersion } from "./registry";
import { scriptFor } from "./runs/config";

/** The model folder and adapter folder to load a version from. */
function modelOf(version: MlModelVersion): { model: string; adapter: string | null } {
  return version.kind === "adapter" ? { model: pathOf(version.base), adapter: version.path } : { model: version.path, adapter: null };
}

async function score(script: string, config: object, onDone: (n: number) => void): Promise<any> {
  const events = await runScript(script, config, (e) => {
    if (e.event === "progress") onDone(e.done);
  }).done;
  return events.find((e) => e.event === "result");
}

async function evaluate(ctx: DevContext, id: string, samples: number, maxTokens: number) {
  const version = getVersion(ctx.project.id, id);
  const dataset = findDataset(ctx.project.id, version.datasetId);
  const split = dataset.counts.test ? "test" : dataset.counts.valid ? "valid" : "train";
  const common = { data_dir: datasetFolder(ctx.root, dataset), split, samples, max_tokens: maxTokens, batch_size: 4, max_seq_length: 2048 };
  const script = scriptFor(version.backend, "evaluate");
  return withJob("evaluate", `Testing ${version.name} v${version.version}`, ctx.project.id, async (job) => {
    const tuned = modelOf(version);
    job.update("Scoring the trained model", 0, samples * 2);
    const after = await score(script, { ...common, ...tuned }, (n) => job.update("Scoring the trained model", n, samples * 2));
    let before = null;
    if (version.method !== "scratch") {
      job.update("Scoring the base model", samples, samples * 2);
      before = await score(script, { ...common, model: pathOf(version.base), adapter: null }, (n) => job.update("Scoring the base model", samples + n, samples * 2));
    }
    const mean = (list: any[]) => (list.length ? list.reduce((a, s) => a + s.overlap, 0) / list.length : 0);
    const asScore = (r: any): MlScore => ({ loss: r.loss, perplexity: r.perplexity, tokens: r.tokens, overlap: mean(r.samples) });
    const evaluation: MlEvaluation = {
      at: new Date().toISOString(),
      split,
      tuned: asScore(after),
      base: before ? asScore(before) : { loss: NaN, perplexity: NaN, tokens: 0, overlap: NaN },
      samples: after.samples.map((s: any, i: number) => ({
        prompt: s.prompt, reference: s.reference, tuned: s.reply, tunedOverlap: s.overlap,
        base: before?.samples[i]?.reply ?? "", baseOverlap: before?.samples[i]?.overlap ?? NaN,
      })),
    };
    return change(ctx.project.id, id, () => ({ evaluation }));
  });
}

async function generate(ctx: DevContext, args: DevMethods["ml.generate"]["args"]): Promise<string> {
  const version = getVersion(ctx.project.id, args.id);
  const messages = [...(args.system.trim() ? [{ role: "system", content: args.system }] : []), { role: "user", content: args.prompt }];
  const model = args.base ? { model: pathOf(version.base), adapter: null } : modelOf(version);
  const label = args.base ? version.baseName : `${version.name} v${version.version}`;
  return withJob("generate", `Trying ${label}`, ctx.project.id, async (job) => {
    let text = "";
    const script = runScript(
      scriptFor(version.backend, "generate"),
      { ...model, messages, temperature: args.temperature, max_tokens: args.maxTokens },
      (e) => {
        if (e.event !== "token") return;
        text += e.text;
        broadcast({ projectId: ctx.project.id, token: e.text });
      }
    );
    job.onStop(script.stop);
    await script.done;
    return text;
  });
}

const handlers: DevHandlers = {
  "ml.evaluate": (ctx, { id, samples, maxTokens }) => evaluate(ctx, id, samples, maxTokens),
  "ml.generate": (ctx, args) => generate(ctx, args),
};

export { handlers, modelOf };
