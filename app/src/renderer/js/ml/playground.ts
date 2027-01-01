// Ask the trained model and its base model the same thing, side by side.
import { node } from "../dom.js";
import { call, projectId } from "../dev/call.js";
import { button, field, input, row, textarea, type Notice } from "../dev/ui.js";
import { onMl } from "./events.js";

export function playground(version: DevItem<MlModelVersion>, notice: Notice): UiElement {
  const root = node("div", "ml-playground");
  const prompt = textarea("Ask something your dataset covers", "", 3, "Prompt");
  const system = input("System prompt (optional)", "", "System prompt");
  const temperature = input("0.7", "0.7", "Temperature");
  temperature.type = "number";
  const tuned = node("pre", "dev-pre ml-reply");
  const base = node("pre", "dev-pre ml-reply");
  const canCompare = version.method !== "scratch";

  const ask = async (out: UiElement, asBase: boolean) => {
    out.textContent = "";
    const stop = onMl((e) => {
      if (e.token && e.projectId === projectId()) out.textContent += e.token;
    });
    try {
      out.textContent = await call("ml.generate", {
        id: version.id,
        base: asBase,
        prompt: prompt.value,
        system: system.value,
        temperature: Number(temperature.value) || 0,
        maxTokens: 300,
      });
    } finally {
      stop();
    }
  };
  const run = button("Ask", notice, async () => {
    if (!prompt.value.trim()) throw new Error("write a prompt first");
    await ask(tuned, false);
    if (canCompare) await ask(base, true);
  }, "primary small");

  const columns = node("div", "ml-columns");
  const column = (title: string, out: UiElement) => {
    const c = node("div");
    c.append(node("strong", "", title), out);
    return c;
  };
  columns.append(column("Trained", tuned));
  if (canCompare) columns.append(column(`Base: ${version.baseName}`, base));
  root.append(node("h3", "", "Try it"), field("Prompt", prompt), row(field("System prompt", system), field("Temperature", temperature), run), columns);
  return root;
}
