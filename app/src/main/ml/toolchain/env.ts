// The Python environment that trains: MLX on Apple Silicon, PyTorch elsewhere.
import * as fs from "fs";
import * as path from "path";
import { hardware } from "../hardware";
import { paths, pythonExe } from "../paths";
import { PACKAGES, PYTHON_VERSION } from "../pins";
import { exec } from "./exec";
import { ensureUv, uvEnv } from "./uv";

type Step = (text: string) => void;
type Stopper = (stop: () => void) => void;

const marker = () => path.join(paths.env(), "anylm-packages.json");

function installed(): string[] {
  try {
    return JSON.parse(fs.readFileSync(marker(), "utf8"));
  } catch {
    return [];
  }
}

async function wanted(): Promise<string[]> {
  const hw = await hardware();
  if (hw.backend === "mlx") return PACKAGES.mlx;
  return hw.gpu ? [...PACKAGES.torch, ...PACKAGES.cuda] : PACKAGES.torch;
}

async function trainingReady(): Promise<boolean> {
  const have = new Set(installed());
  return fs.existsSync(pythonExe()) && (await wanted()).every((p) => have.has(p));
}

function exportReady(): boolean {
  const have = new Set(installed());
  return PACKAGES.export.every((p) => have.has(p)) && have.has("gguf-py");
}

function pythonVersion(): string | null {
  const cfg = path.join(paths.env(), "pyvenv.cfg");
  if (!fs.existsSync(cfg)) return null;
  return /version(?:_info)?\s*=\s*([\d.]+)/.exec(fs.readFileSync(cfg, "utf8"))?.[1] || null;
}

async function pip(uv: string, packages: string[], step: Step, onStop: Stopper): Promise<void> {
  const run = exec(uv, ["pip", "install", "--python", pythonExe(), ...packages], { ...uvEnv(), UV_TORCH_BACKEND: "auto" }, step);
  onStop(run.stop);
  await run.done;
  fs.writeFileSync(marker(), JSON.stringify([...new Set([...installed(), ...packages.map((p) => (fs.existsSync(p) ? "gguf-py" : p))])]));
}

async function ensureTraining(step: Step, onStop: Stopper): Promise<void> {
  const uv = await ensureUv(step);
  if (!fs.existsSync(pythonExe())) {
    step(`Installing Python ${PYTHON_VERSION}`);
    const venv = exec(uv, ["venv", "--python", PYTHON_VERSION, paths.env()], uvEnv(), step);
    onStop(venv.stop);
    await venv.done;
  }
  if (!(await trainingReady())) await pip(uv, await wanted(), (line) => step(`Installing packages: ${line}`), onStop);
}

/** Adds what the GGUF converter needs, from the llama.cpp source folder. */
async function ensureExport(ggufPy: string, step: Step, onStop: Stopper): Promise<void> {
  await ensureTraining(step, onStop);
  if (exportReady()) return;
  const uv = await ensureUv(step);
  await pip(uv, [...PACKAGES.export, ggufPy], (line) => step(`Installing export tools: ${line}`), onStop);
}

export { ensureTraining, ensureExport, trainingReady, exportReady, pythonVersion };
