// What this computer can train with: Apple's GPU through MLX, an NVIDIA GPU
// through PyTorch, or only the processor.
import * as os from "os";
import { run } from "../dev/run";
import { llamaAsset } from "./pins";

let cached: Promise<MlHardware> | null = null;

async function nvidia(): Promise<{ name: string; memoryGb: number } | null> {
  const out = await run("nvidia-smi", ["--query-gpu=name,memory.total", "--format=csv,noheader,nounits"], os.homedir());
  if (out.code !== 0) return null;
  const [name, memory] = out.stdout.trim().split("\n")[0].split(",").map((s) => s.trim());
  return name ? { name, memoryGb: Math.round(Number(memory) / 1024) } : null;
}

async function detect(): Promise<MlHardware> {
  const { platform, arch } = process;
  const memoryGb = Math.round(os.totalmem() / 1024 ** 3);
  const chip = os.cpus()[0]?.model?.trim() || arch;
  const base = { platform, arch, chip, memoryGb, llamaCpp: !!llamaAsset(platform, arch) };
  if (platform === "darwin" && arch === "arm64") {
    return { ...base, gpu: chip, gpuMemoryGb: null, backend: "mlx", accelerator: "Apple GPU (MLX)", qlora: true };
  }
  const gpu = await nvidia();
  if (gpu) {
    return { ...base, gpu: gpu.name, gpuMemoryGb: gpu.memoryGb, backend: "torch", accelerator: "NVIDIA GPU (PyTorch, CUDA)", qlora: true };
  }
  return { ...base, gpu: null, gpuMemoryGb: null, backend: "torch", accelerator: "Processor only (PyTorch)", qlora: false };
}

function hardware(): Promise<MlHardware> {
  return (cached ||= detect());
}

/** Memory training needs, against what this computer has. */
function memoryFit(hw: MlHardware, billions: number, method: TrainMethod): MemoryFit {
  const perBillion = { lora: 2.4, dora: 2.6, qlora: 0.9, full: 16, scratch: 16 }[method];
  const needGb = Math.round((billions * perBillion + 1.5) * 10) / 10;
  // Apple's GPU shares memory with everything else; leave room for it.
  const haveGb = hw.gpuMemoryGb ?? Math.round(hw.memoryGb * (hw.backend === "mlx" ? 0.7 : 0.6));
  const level: CheckLevel = needGb <= haveGb * 0.8 ? "ok" : needGb <= haveGb ? "warn" : "fail";
  const text =
    level === "ok" ? `Needs about ${needGb} GB. This computer has about ${haveGb} GB for training.`
    : level === "warn" ? `Needs about ${needGb} GB, close to the ${haveGb} GB available. Close other apps, or use a smaller batch.`
    : `Needs about ${needGb} GB, more than the ${haveGb} GB available. Choose QLoRA or a smaller model.`;
  return { needGb, haveGb, level, text };
}

export { hardware, memoryFit };
