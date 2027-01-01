// Model setup: this computer, the training tools, a Hugging Face token and the
// base models to start from.
import { node } from "../dom.js";
import { call } from "../dev/call.js";
import type { Panel } from "../dev/panel.js";
import { badge, button, createNotice, field, input, row, table } from "../dev/ui.js";
import { baseModels } from "./base-models.js";
import { onJob } from "./events.js";
import { facts } from "./facts.js";
import { jobBar } from "./job-bar.js";

function hardwareTable(hw: MlHardware): UiElement {
  const gpu = hw.gpu ? `${hw.gpu}${hw.gpuMemoryGb ? `, ${hw.gpuMemoryGb} GB` : ""}` : "None found";
  return facts([
    ["Computer", `${hw.chip} (${hw.platform} ${hw.arch})`],
    ["Memory", `${hw.memoryGb} GB`],
    ["Graphics", gpu],
    ["Trains on", hw.accelerator],
    ["4-bit QLoRA", hw.qlora ? "Available" : "Not on this computer"],
  ]);
}

function toolsTable(tools: MlTools): UiElement {
  const state = (ok: boolean) => badge(ok ? "Installed" : "Not installed", ok ? "ok" : "warn");
  return table(["Tool", "State", "Used for"], [
    ["Python", tools.python ? badge(`Python ${tools.python}`, "ok") : state(false), "Runs training, evaluation and export"],
    ["Training libraries", state(tools.training), "Fine-tuning and training"],
    ["GGUF converter", state(tools.exportTools), "Exporting for Ollama and llama.cpp"],
    ["llama.cpp", state(tools.llamaCpp), "Quantizing and the local server"],
  ]);
}

async function render(body: UiElement): Promise<() => void> {
  const notice = createNotice();
  const top = node("div");
  const models = node("div");
  const job = jobBar(["setup", "download"]);
  const token = input("hf_...", "", "Hugging Face token");
  token.type = "password";

  const paint = async () => {
    const setup = await call("ml.setup", {});
    const install = button(setup.tools.training ? "Update training tools" : "Install training tools", notice, async () => {
      await call("ml.install", {});
      notice.say("The training tools are ready.");
      await paint();
    }, setup.tools.training ? "ghost small" : "primary small");
    const exportReady = setup.tools.exportTools && setup.tools.llamaCpp;
    const exporter = exportReady ? null : button("Install export tools", notice, async () => {
      await call("ml.install", { exportTools: true });
      notice.say("The export tools are ready.");
      await paint();
    });
    top.replaceChildren(
      node("h3", "", "This computer"),
      hardwareTable(setup.hardware),
      node("h3", "", "Tools"),
      node("p", "dev-muted", "AnyLM keeps its own Python in its data folder, so nothing on your system changes. The first install downloads about 1 to 3 GB."),
      toolsTable(setup.tools),
      row(install, exporter),
      node("h3", "", "Hugging Face"),
      node("p", "dev-muted", setup.hfToken
        ? "A token is saved, encrypted on this computer. It is used for gated models such as Llama and for uploads."
        : "Optional. Needed for gated models such as Llama, and to upload your models."),
      row(token, button("Save token", notice, async () => {
        await call("ml.token", { token: token.value.trim() });
        token.value = "";
        notice.say("Saved.");
        await paint();
      }))
    );
    models.replaceChildren(await baseModels(notice, setup.hardware));
  };
  body.append(job.root, notice.root, top, models);
  await paint();
  // Install and download buttons should reflect what just finished.
  let wasBusy = false;
  const stop = onJob((j) => {
    const busy = !!j && (j.kind === "setup" || j.kind === "download");
    if (wasBusy && !busy) void paint().catch((e) => notice.fail(e));
    wasBusy = busy;
  });
  return () => {
    job.leave();
    stop();
  };
}

export const mlSetupPanel: Panel = {
  id: "ml-setup",
  className: "ml-panel",
  title: "Model setup",
  help: "Check this computer, install the training tools and get base models.",
  render,
};
