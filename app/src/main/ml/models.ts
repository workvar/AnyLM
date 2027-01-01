// Base models to start from: a short list of small open models, plus any
// folder you add. Downloads come from Hugging Face.
import { dialog } from "electron";
import * as fs from "fs";
import * as path from "path";
import { hardware, memoryFit } from "./hardware";
import { withJob } from "./jobs";
import { paths } from "./paths";
import { runScript } from "./python";
import { readSettings, writeSettings } from "./settings";

type Entry = Omit<BaseModel, "downloaded" | "path">;

const CATALOG: Entry[] = [
  { id: "HuggingFaceTB/SmolLM2-135M-Instruct", name: "SmolLM2 135M Instruct", params: 0.13, license: "Apache-2.0", gated: false, note: "Tiny. Trains in minutes, good for trying the workflow." },
  { id: "HuggingFaceTB/SmolLM2-360M-Instruct", name: "SmolLM2 360M Instruct", params: 0.36, license: "Apache-2.0", gated: false, note: "Small and quick, for narrow tasks." },
  { id: "Qwen/Qwen2.5-0.5B-Instruct", name: "Qwen2.5 0.5B Instruct", params: 0.49, license: "Apache-2.0", gated: false, note: "Small chat model that fine-tunes well." },
  { id: "Qwen/Qwen3-0.6B", name: "Qwen3 0.6B", params: 0.75, license: "Apache-2.0", gated: false, note: "Newest small Qwen, with thinking." },
  { id: "Qwen/Qwen2.5-1.5B-Instruct", name: "Qwen2.5 1.5B Instruct", params: 1.54, license: "Apache-2.0", gated: false, note: "A good balance of quality and speed." },
  { id: "Qwen/Qwen2.5-Coder-1.5B-Instruct", name: "Qwen2.5 Coder 1.5B Instruct", params: 1.54, license: "Apache-2.0", gated: false, note: "Tuned for code." },
  { id: "Qwen/Qwen3-1.7B", name: "Qwen3 1.7B", params: 2.03, license: "Apache-2.0", gated: false, note: "Stronger small model, with thinking." },
  { id: "meta-llama/Llama-3.2-1B-Instruct", name: "Llama 3.2 1B Instruct", params: 1.24, license: "Llama 3.2", gated: true, note: "Accept Meta's license on Hugging Face first." },
  { id: "Qwen/Qwen3-4B-Instruct-2507", name: "Qwen3 4B Instruct", params: 4.02, license: "Apache-2.0", gated: false, note: "Needs 16 GB or more, or QLoRA." },
  { id: "Qwen/Qwen2.5-7B-Instruct", name: "Qwen2.5 7B Instruct", params: 7.62, license: "Apache-2.0", gated: false, note: "Needs 32 GB or more, or QLoRA." },
];

const folderOf = (id: string) => path.join(paths.models(), id.replace("/", "__"));
const isModel = (dir: string) =>
  fs.existsSync(path.join(dir, "config.json")) && fs.readdirSync(dir).some((f) => f.endsWith(".safetensors"));

/** Parameter count from a local model's weights, in billions. */
function paramsOf(dir: string): number {
  try {
    const index = JSON.parse(fs.readFileSync(path.join(dir, "model.safetensors.index.json"), "utf8"));
    if (index.metadata?.total_parameters) return index.metadata.total_parameters / 1e9;
    if (index.metadata?.total_size) return index.metadata.total_size / 2e9;
  } catch {}
  const bytes = fs.readdirSync(dir).filter((f) => f.endsWith(".safetensors")).reduce((sum, f) => sum + fs.statSync(path.join(dir, f)).size, 0);
  return Math.round((bytes / 2e9) * 100) / 100;
}

function list(): BaseModel[] {
  const known = CATALOG.map((entry) => {
    const dir = folderOf(entry.id);
    const downloaded = fs.existsSync(dir) && isModel(dir) && fs.existsSync(path.join(dir, ".anylm-complete"));
    return { ...entry, downloaded, path: downloaded ? dir : null };
  });
  const local = (readSettings().localModels || []).filter((dir) => fs.existsSync(dir)).map((dir) => ({
    id: `local:${dir}`, name: path.basename(dir), params: paramsOf(dir), license: "Your own", gated: false,
    note: dir, downloaded: true, path: dir,
  }));
  return [...local, ...known];
}

function find(id: string): BaseModel {
  const model = list().find((m) => m.id === id);
  if (!model) throw new Error("that base model is not in the list");
  return model;
}

/** The folder of a base model that is on this computer. */
function pathOf(id: string): string {
  const model = find(id);
  if (!model.path) throw new Error(`${model.name} is not downloaded yet`);
  return model.path;
}

function folderSize(dir: string): number {
  let total = 0;
  const visit = (d: string) => {
    for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, entry.name);
      if (entry.isDirectory()) visit(full);
      else if (entry.isFile()) total += fs.statSync(full).size;
    }
  };
  if (fs.existsSync(dir)) visit(dir);
  return total;
}

async function downloadModel(id: string, projectId: string | null): Promise<BaseModel[]> {
  const entry = CATALOG.find((m) => m.id === id);
  if (!entry) throw new Error("only models in the list can be downloaded");
  const out = folderOf(id);
  await withJob("download", `Downloading ${entry.name}`, projectId, async (job) => {
    let total = 0;
    const script = runScript("download.py", { repo: id, out }, (e) => {
      if (e.event === "start") total = e.total;
    });
    job.onStop(script.stop);
    const timer = setInterval(() => {
      const done = folderSize(out);
      job.update(`${Math.round(done / 1e6)} of ${Math.round(total / 1e6)} MB`, done, total || undefined);
    }, 1000);
    try {
      await script.done;
    } catch (e) {
      const text = (e as Error).message;
      if (/401|403|gated|restricted/i.test(text)) {
        throw new Error(`${entry.name} needs access. Accept its license on huggingface.co, then add a Hugging Face token in Model setup.`);
      }
      throw e;
    } finally {
      clearInterval(timer);
    }
    fs.writeFileSync(path.join(out, ".anylm-complete"), new Date().toISOString());
  });
  return list();
}

async function addFolder(): Promise<BaseModel[]> {
  const { canceled, filePaths } = await dialog.showOpenDialog({
    title: "Choose a model folder (Hugging Face format, with safetensors)",
    properties: ["openDirectory"],
  });
  if (canceled || !filePaths[0]) return list();
  if (!isModel(filePaths[0])) throw new Error("that folder has no config.json and safetensors weights");
  writeSettings({ localModels: [...new Set([...(readSettings().localModels || []), filePaths[0]])] });
  return list();
}

async function fit(id: string, method: TrainMethod): Promise<MemoryFit> {
  const model = find(id);
  return memoryFit(await hardware(), method === "scratch" ? 0.05 : model.params, method);
}

export { list, find, pathOf, downloadModel, addFolder, fit };
