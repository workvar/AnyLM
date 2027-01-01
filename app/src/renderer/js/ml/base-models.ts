// The base models you can fine-tune, with download buttons and whether each
// fits in this computer's memory.
import { node } from "../dom.js";
import { call } from "../dev/call.js";
import { badge, button, row, table, type Notice } from "../dev/ui.js";

const FIT_TONE: Record<CheckLevel, "ok" | "warn" | "fail"> = { ok: "ok", warn: "warn", fail: "fail" };

export async function baseModels(notice: Notice, hw: MlHardware): Promise<UiElement> {
  const root = node("div");
  const models = await call("ml.models", {});
  const method: TrainMethod = hw.qlora ? "qlora" : "lora";
  const fits = await Promise.all(models.map((m) => call("ml.models.fit", { base: m.id, method }).catch(() => null)));
  const rows = models.map((m, i) => {
    const fit = fits[i];
    const get = m.downloaded
      ? badge("Downloaded", "ok")
      : button("Download", notice, async () => {
          await call("ml.models.download", { id: m.id });
          notice.say(`${m.name} is downloaded.`);
        });
    const name = node("span", "", m.name);
    name.title = m.id;
    return [
      name,
      m.params ? `${m.params}B` : "",
      m.license + (m.gated ? ", needs a token" : ""),
      fit ? badge(fit.text, FIT_TONE[fit.level]) : "",
      m.note,
      get,
    ];
  });
  const add = button("Add a model folder", notice, async () => {
    await call("ml.models.addFolder", {});
    root.replaceWith(await baseModels(notice, hw));
  });
  root.append(
    node("h3", "", "Base models"),
    node("p", "dev-muted", `Memory shown for ${method === "qlora" ? "QLoRA" : "LoRA"} training. Folders with a Hugging Face model (config.json and safetensors) can be added too.`),
    table(["Model", "Size", "License", "Memory", "Good for", ""], rows),
    row(add)
  );
  return root;
}
