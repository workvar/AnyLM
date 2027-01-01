// Shapes of model development: datasets, training runs, model versions,
// exports and deployments. Shared by the main process and the renderer.
// Ambient on purpose (no imports or exports); merges into dev.d.ts.

type MlBackend = "mlx" | "torch";
type TrainMethod = "lora" | "qlora" | "dora" | "full" | "scratch";
type ScratchSize = "tiny" | "small" | "medium";

interface MlHardware {
  platform: string;
  arch: string;
  chip: string;
  memoryGb: number;
  gpu: string | null;
  gpuMemoryGb: number | null;
  backend: MlBackend;
  accelerator: string;
  /** 4-bit QLoRA works here. */
  qlora: boolean;
  /** GGUF quantizing and serving tools exist for this system. */
  llamaCpp: boolean;
}

interface MlTools {
  python: string | null;
  training: boolean;
  exportTools: boolean;
  llamaCpp: boolean;
}

interface MlSetup {
  hardware: MlHardware;
  tools: MlTools;
  hfToken: boolean;
  job: MlJob | null;
}

interface BaseModel {
  /** Hugging Face repository, or "local:" and a folder. */
  id: string;
  name: string;
  /** Billions of parameters. */
  params: number;
  license: string;
  gated: boolean;
  note: string;
  downloaded: boolean;
  path: string | null;
}

interface MemoryFit {
  needGb: number;
  haveGb: number;
  level: CheckLevel;
  text: string;
}

type DatasetFormat = "chat" | "instruction" | "text";

interface DatasetMapping {
  format: DatasetFormat;
  prompt?: string;
  completion?: string;
  system?: string;
  text?: string;
}

interface DatasetPreview {
  columns: string[];
  rows: string[][];
  total: number;
  /** Rows already in a training shape, such as chat messages. */
  ready: DatasetFormat | null;
  guess: DatasetMapping;
}

type DatasetSource =
  | { kind: "file"; path: string }
  | { kind: "chats" }
  | { kind: "synthetic"; teacher: string; task: string; examples: string; count: number };

interface DatasetSplit {
  valid: number;
  test: number;
  seed: number;
}

interface DatasetRecord {
  name: string;
  /** Folder inside the project, with train.jsonl, valid.jsonl and test.jsonl. */
  folder: string;
  format: DatasetFormat;
  source: string;
  counts: { train: number; valid: number; test: number };
  stats: { avgChars: number; maxChars: number; estTokens: number; dropped: number };
}

interface TrainSettings {
  name: string;
  base: string;
  datasetId: string;
  method: TrainMethod;
  iters: number;
  batchSize: number;
  learningRate: number;
  warmup: number;
  schedule: "constant" | "cosine";
  loraRank: number;
  loraAlpha: number;
  loraDropout: number;
  numLayers: number;
  maxSeqLength: number;
  maskPrompt: boolean;
  gradAccum: number;
  gradCheckpoint: boolean;
  evalEvery: number;
  saveEvery: number;
  seed: number;
  scratchSize: ScratchSize;
}

type RunStatus = "running" | "stopping" | "stopped" | "done" | "failed";

interface RunMetric {
  step: number;
  loss?: number;
  valLoss?: number;
  lr?: number;
  tokensPerSecond?: number;
  peakMemoryGb?: number | null;
}

interface TrainRun {
  settings: TrainSettings;
  backend: MlBackend;
  status: RunStatus;
  step: number;
  total: number;
  startedAt: string;
  finishedAt: string | null;
  error: string | null;
  device: string;
  trainable: number;
  parameters: number;
  examples: number;
  lastLoss: number | null;
  bestValLoss: number | null;
  checkpoints: Array<{ step: number; path: string }>;
  /** Adapter or model folder, once finished. */
  output: string | null;
  resumedFrom: string | null;
  /** Model version made from this run. */
  modelId: string | null;
}

interface MlScore {
  loss: number;
  perplexity: number;
  tokens: number;
  overlap: number;
}

interface MlEvaluation {
  at: string;
  split: string;
  base: MlScore;
  tuned: MlScore;
  samples: Array<{ prompt: string; reference: string; base: string; tuned: string; baseOverlap: number; tunedOverlap: number }>;
}

type GgufQuant = "f16" | "q8_0" | "q5_k_m" | "q4_k_m";

interface MlExport {
  quant: GgufQuant;
  path: string;
  bytes: number;
  at: string;
}

interface MlDeployment {
  kind: "ollama" | "bundle" | "server" | "hub";
  /** Ollama name, folder, address or repository. */
  target: string;
  at: string;
}

interface MlModelVersion {
  name: string;
  version: number;
  runId: string;
  base: string;
  baseName: string;
  datasetId: string;
  datasetName: string;
  method: TrainMethod;
  backend: MlBackend;
  kind: "adapter" | "full";
  path: string;
  merged: string | null;
  exports: MlExport[];
  evaluation: MlEvaluation | null;
  deployments: MlDeployment[];
  notes: string;
}

type MlJobKind = "setup" | "download" | "train" | "evaluate" | "merge" | "export" | "deploy" | "generate" | "synthesize";

interface MlJob {
  id: string;
  kind: MlJobKind;
  label: string;
  projectId: string | null;
  text: string;
  done?: number;
  total?: number;
}

interface MlServer {
  modelId: string;
  address: string;
  port: number;
}

/** Pushed to the window while jobs and runs change. */
interface MlEvent {
  projectId: string | null;
  job?: MlJob | null;
  run?: DevItem<TrainRun>;
  metric?: RunMetric;
  token?: string;
  log?: string;
}

interface BundleOptions {
  modelId: string;
  quant: GgufQuant;
  system: string;
  temperature: number;
  contextLength: number;
}

interface DevMethods {
  "ml.setup": { args: {}; result: MlSetup };
  "ml.install": { args: { exportTools?: boolean }; result: MlSetup };
  "ml.token": { args: { token: string }; result: boolean };
  "ml.cancel": { args: {}; result: boolean };
  "ml.models": { args: {}; result: BaseModel[] };
  "ml.models.download": { args: { id: string }; result: BaseModel[] };
  "ml.models.addFolder": { args: {}; result: BaseModel[] };
  "ml.models.fit": { args: { base: string; method: TrainMethod }; result: MemoryFit };
  "ml.datasets.list": { args: {}; result: DevItem<DatasetRecord>[] };
  "ml.datasets.pick": { args: {}; result: string | null };
  "ml.datasets.preview": { args: { path: string }; result: DatasetPreview };
  "ml.datasets.create": { args: { name: string; source: DatasetSource; mapping: DatasetMapping; split: DatasetSplit }; result: DevItem<DatasetRecord> };
  "ml.datasets.sample": { args: { id: string; split: string }; result: Array<Record<string, unknown>> };
  "ml.datasets.remove": { args: { id: string }; result: boolean };
  "ml.runs.list": { args: {}; result: DevItem<TrainRun>[] };
  "ml.runs.start": { args: { settings: TrainSettings }; result: DevItem<TrainRun> };
  "ml.runs.resume": { args: { id: string; checkpoint?: string; iters?: number }; result: DevItem<TrainRun> };
  "ml.runs.stop": { args: { id: string }; result: boolean };
  "ml.runs.metrics": { args: { id: string }; result: RunMetric[] };
  "ml.runs.remove": { args: { id: string }; result: boolean };
  "ml.registry.list": { args: {}; result: DevItem<MlModelVersion>[] };
  "ml.registry.update": { args: { id: string; name?: string; notes?: string }; result: DevItem<MlModelVersion> };
  "ml.registry.remove": { args: { id: string }; result: boolean };
  "ml.evaluate": { args: { id: string; samples: number; maxTokens: number }; result: DevItem<MlModelVersion> };
  "ml.generate": { args: { id: string; base?: boolean; prompt: string; system: string; temperature: number; maxTokens: number }; result: string };
  "ml.export": { args: { id: string; quant: GgufQuant }; result: DevItem<MlModelVersion> };
  "ml.deploy.ollama": { args: { id: string; quant: GgufQuant; name: string; system: string; temperature: number; contextLength: number }; result: DevItem<MlModelVersion> };
  "ml.deploy.bundle": { args: BundleOptions; result: DevItem<MlModelVersion> };
  "ml.deploy.hub": { args: { id: string; repo: string; private: boolean }; result: DevItem<MlModelVersion> };
  "ml.serve.start": { args: { id: string; quant: GgufQuant; port: number }; result: MlServer };
  "ml.serve.stop": { args: {}; result: boolean };
  "ml.serve.state": { args: {}; result: MlServer | null };
}
