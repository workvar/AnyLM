// The settings of a training run, with sensible defaults for each method.
import { node } from "../dom.js";
import { checkbox, field, input, row, select } from "../dev/ui.js";

const RATE: Record<TrainMethod, number> = { lora: 1e-4, qlora: 1e-4, dora: 1e-4, full: 1e-5, scratch: 3e-4 };
const SIZES: Array<[ScratchSize, string]> = [
  ["tiny", "Tiny, about 5M parameters"],
  ["small", "Small, about 30M parameters"],
  ["medium", "Medium, about 100M parameters"],
];

function number(value: number, label: string): UiElement {
  const i = input(String(value), String(value), label);
  i.type = "number";
  i.setAttribute("step", "any");
  return i;
}

export function trainFields() {
  const iters = number(600, "Steps");
  const batch = number(4, "Batch size");
  const rate = number(1e-4, "Learning rate");
  const seq = number(2048, "Longest example in tokens");
  const warmup = number(50, "Warmup steps");
  const schedule = select("Schedule", [["cosine", "Cosine decay"], ["constant", "Constant"]]);
  const rank = number(16, "LoRA rank");
  const alpha = number(32, "LoRA alpha");
  const dropout = number(0.05, "LoRA dropout");
  const layers = number(16, "Layers to adapt");
  const accum = number(1, "Gradient accumulation");
  const evalEvery = number(100, "Validate every");
  const saveEvery = number(200, "Checkpoint every");
  const seed = number(42, "Seed");
  const size = select("Model size", SIZES, "small");
  const mask = checkbox("Learn only from the replies, not the prompts", true);
  const checkpointing = checkbox("Gradient checkpointing (less memory, slower)", false);

  const lora = row(field("Rank", rank), field("Alpha", alpha), field("Dropout", dropout), field("Layers to adapt", layers));
  const scratch = row(field("New model size", size));
  const advanced = node("details", "dev-details ml-advanced");
  advanced.append(
    node("summary", "", "Advanced settings"),
    row(field("Warmup steps", warmup), field("Schedule", schedule), field("Gradient accumulation", accum)),
    lora,
    scratch,
    row(field("Validate every", evalEvery), field("Checkpoint every", saveEvery), field("Seed", seed)),
    mask.root,
    checkpointing.root
  );
  const root = node("div");
  root.append(row(field("Steps", iters), field("Batch size", batch), field("Learning rate", rate), field("Longest example (tokens)", seq)), advanced);

  /** Shows the settings that apply to a method, and its usual learning rate. */
  const forMethod = (method: TrainMethod) => {
    lora.classList.toggle("hidden", method === "full" || method === "scratch");
    scratch.classList.toggle("hidden", method !== "scratch");
    rate.value = String(RATE[method]);
  };
  const num = (i: UiElement) => Number(i.value);
  const value = (): Omit<TrainSettings, "name" | "base" | "datasetId" | "method"> => ({
    iters: num(iters),
    batchSize: num(batch),
    learningRate: num(rate),
    warmup: num(warmup),
    schedule: schedule.value as TrainSettings["schedule"],
    loraRank: num(rank),
    loraAlpha: num(alpha),
    loraDropout: num(dropout),
    numLayers: num(layers),
    maxSeqLength: num(seq),
    maskPrompt: mask.box.checked,
    gradAccum: num(accum),
    gradCheckpoint: checkpointing.box.checked,
    evalEvery: num(evalEvery),
    saveEvery: num(saveEvery),
    seed: num(seed),
    scratchSize: size.value as ScratchSize,
  });
  return { root, forMethod, value };
}
