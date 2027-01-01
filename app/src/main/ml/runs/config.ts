// The JSON config a training script reads, from the settings you chose.
import { datasetFolder, findDataset } from "../datasets";
import { pathOf } from "../models";

function checkSettings(s: TrainSettings, hw: MlHardware): void {
  const positive = { iters: s.iters, batchSize: s.batchSize, maxSeqLength: s.maxSeqLength, gradAccum: s.gradAccum };
  for (const [name, value] of Object.entries(positive)) {
    if (!Number.isInteger(value) || value < 1) throw new Error(`${name} must be a whole number above 0`);
  }
  if (!(s.learningRate > 0 && s.learningRate < 1)) throw new Error("the learning rate must be between 0 and 1");
  if (s.method === "qlora" && !hw.qlora) throw new Error("QLoRA needs an Apple Silicon Mac or an NVIDIA GPU. Choose LoRA instead.");
}

function scriptConfig(projectId: string, root: string, s: TrainSettings, outDir: string, resume: string | null) {
  const dataset = findDataset(projectId, s.datasetId);
  if (dataset.counts.train < s.batchSize) {
    throw new Error(`the dataset has ${dataset.counts.train} training examples, fewer than the batch size of ${s.batchSize}`);
  }
  return {
    base: pathOf(s.base),
    data_dir: datasetFolder(root, dataset),
    out_dir: outDir,
    method: s.method,
    iters: s.iters,
    batch_size: s.batchSize,
    learning_rate: s.learningRate,
    warmup: s.warmup,
    schedule: s.schedule,
    lora_rank: s.loraRank,
    lora_alpha: s.loraAlpha,
    lora_dropout: s.loraDropout,
    num_layers: s.numLayers,
    max_seq_length: s.maxSeqLength,
    mask_prompt: s.maskPrompt && dataset.format !== "text",
    grad_accum: s.gradAccum,
    grad_checkpoint: s.gradCheckpoint,
    eval_every: s.evalEvery,
    save_every: s.saveEvery,
    report_every: Math.max(1, Math.min(10, Math.floor(s.iters / 50) || 1)),
    seed: s.seed,
    scratch_size: s.scratchSize,
    resume,
  };
}

const scriptFor = (backend: MlBackend, task: "train" | "evaluate" | "merge" | "generate") => `${task}_${backend}.py`;

export { checkSettings, scriptConfig, scriptFor };
