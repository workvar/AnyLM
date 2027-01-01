// Deploy sections that stay on this computer: GGUF files, Ollama and a server.
import { node } from "../dom.js";
import { call } from "../dev/call.js";
import type { Workspace } from "../dev/panel.js";
import { button, copyText, field, input, row, select, table, textarea, type Notice } from "../dev/ui.js";
import { bytes, QUANTS } from "./format.js";

export interface DeployContext {
  version: DevItem<MlModelVersion>;
  notice: Notice;
  workspace: Workspace;
  changed(): Promise<void>;
}

export const quantPicker = () => select("Quantization", QUANTS, "q4_k_m");

function section(title: string, help: string, ...children: UiElement[]): UiElement {
  const root = node("section", "ml-section");
  root.append(node("h3", "", title), node("p", "dev-muted", help), ...children);
  return root;
}

export function exportSection({ version, notice, changed }: DeployContext): UiElement {
  const quant = quantPicker();
  const files = version.exports.length
    ? table(["Format", "Size", "File", "Made"], version.exports.map((e) => [e.quant.toUpperCase(), bytes(e.bytes), e.path, new Date(e.at).toLocaleString()]))
    : node("p", "dev-muted", "No GGUF files yet.");
  const go = button("Export GGUF", notice, async () => {
    await call("ml.export", { id: version.id, quant: quant.value as GgufQuant });
    notice.say("Exported.");
    await changed();
  }, "primary small");
  return section("1. Export to GGUF", "Merges the adapter into the base model and writes one GGUF file, the format Ollama and llama.cpp run.", row(field("Quantization", quant), go), files);
}

export function ollamaSection({ version, notice, changed }: DeployContext): UiElement {
  const name = input("support-bot", `${version.name}:v${version.version}`, "Ollama model name");
  const quant = quantPicker();
  const system = textarea("You are a helpful support assistant.", "", 2, "System prompt");
  const temperature = input("0.7", "0.7", "Temperature");
  const context = input("4096", "4096", "Context length");
  temperature.type = context.type = "number";
  const go = button("Add to Ollama", notice, async () => {
    await call("ml.deploy.ollama", {
      id: version.id, quant: quant.value as GgufQuant, name: name.value, system: system.value,
      temperature: Number(temperature.value) || 0.7, contextLength: Number(context.value) || 4096,
    });
    notice.say(`Added to Ollama. It now shows in the model list of every chat.`);
    await changed();
  }, "primary small");
  return section("2. Run it in Ollama", "Adds the model to your local Ollama, so you can chat with it in AnyLM and call it from your code.",
    row(field("Name", name), field("Quantization", quant), field("Temperature", temperature), field("Context length", context)),
    field("System prompt", system), row(go));
}

export async function serverSection({ version, notice, changed }: DeployContext): Promise<UiElement> {
  const state = await call("ml.serve.state", {});
  const port = input("8088", String(state?.port || 8088), "Port");
  port.type = "number";
  const quant = quantPicker();
  const info = node("div");
  if (state) {
    const example = `curl ${state.address}/v1/chat/completions -H "Content-Type: application/json" -d '{"messages":[{"role":"user","content":"Hello"}]}'`;
    info.append(node("p", "", `Serving at ${state.address} (OpenAI compatible).`), node("pre", "dev-pre", example), row(button("Copy request", null, () => copyText(example))));
  }
  const start = button(state ? "Restart with this model" : "Start server", notice, async () => {
    await call("ml.serve.start", { id: version.id, quant: quant.value as GgufQuant, port: Number(port.value) || 8088 });
    await changed();
  });
  const stop = state ? button("Stop server", notice, async () => {
    await call("ml.serve.stop", {});
    await changed();
  }) : null;
  return section("3. Serve it locally", "Starts llama.cpp's server on this computer, with an OpenAI compatible API, for testing your app against it.",
    row(field("Port", port), field("Quantization", quant), start, stop), info);
}
