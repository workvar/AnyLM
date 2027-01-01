// Adds a GGUF file to Ollama as a model, so every chat in AnyLM can use it.
import * as fs from "fs";
import * as http from "http";
import { sha256Of } from "../download";
import { HOST } from "../../model-info";

function uploadBlob(file: string, digest: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const url = new URL(`/api/blobs/${digest}`, HOST);
    const req = http.request(url, { method: "POST", headers: { "Content-Length": fs.statSync(file).size } }, (res) => {
      res.resume();
      res.on("end", () => ((res.statusCode || 0) < 300 ? resolve() : reject(new Error(`Ollama refused the file (HTTP ${res.statusCode})`))));
    });
    req.on("error", (e) => reject(new Error(`Ollama could not be reached: ${e.message}`)));
    fs.createReadStream(file).pipe(req);
  });
}

interface OllamaModel {
  name: string;
  file: string;
  system: string;
  temperature: number;
  contextLength: number;
}

/** A name Ollama accepts: lowercase letters, digits, dashes, and one tag. */
function ollamaName(name: string): string {
  const [model, tag] = name.trim().toLowerCase().split(":");
  const clean = (s: string) => s.replace(/[^a-z0-9._/-]+/g, "-").replace(/^-+|-+$/g, "");
  if (!clean(model || "")) throw new Error("give the model a name, such as support-bot");
  return `${clean(model)}:${clean(tag || "") || "latest"}`;
}

async function createInOllama({ name, file, system, temperature, contextLength }: OllamaModel): Promise<string> {
  const model = ollamaName(name);
  const digest = `sha256:${await sha256Of(file)}`;
  await uploadBlob(file, digest);
  const res = await fetch(`${HOST}/api/create`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model, stream: false, files: { "model.gguf": digest },
      ...(system.trim() ? { system } : {}),
      parameters: { temperature, num_ctx: contextLength },
    }),
  });
  const body = (await res.json().catch(() => ({}))) as { error?: string; status?: string };
  if (!res.ok || body.error) throw new Error(`Ollama could not create the model: ${body.error || res.status}`);
  return model;
}

export { createInOllama, ollamaName };
