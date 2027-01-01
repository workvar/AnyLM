// Deploy sections that leave this computer: a Docker bundle and Hugging Face.
import { node } from "../dom.js";
import { call } from "../dev/call.js";
import { button, checkbox, field, input, row, textarea } from "../dev/ui.js";
import { quantPicker, type DeployContext } from "./deploy-local.js";

export function bundleSection({ version, notice, changed, workspace }: DeployContext): UiElement {
  const root = node("section", "ml-section");
  const quant = quantPicker();
  const system = textarea("You are a helpful support assistant.", "", 2, "System prompt");
  const go = button("Write bundle", notice, async () => {
    const saved = await call("ml.deploy.bundle", { modelId: version.id, quant: quant.value as GgufQuant, system: system.value, temperature: 0.7, contextLength: 4096 });
    const folder = saved.deployments[0].target; // newest first
    notice.say(`Wrote ${folder} in this project.`);
    await changed();
    workspace.show("files", { path: `${folder}/README.md` });
  }, "primary small");
  root.append(
    node("h3", "", "4. Bundle for a server"),
    node("p", "dev-muted", "Writes a deploy folder in this project: the GGUF file, a Modelfile, a Dockerfile on a pinned llama.cpp image, docker-compose.yml, a smoke test and a model card."),
    row(field("Quantization", quant)),
    field("System prompt", system),
    row(go)
  );
  return root;
}

export function hubSection({ version, notice, changed }: DeployContext): UiElement {
  const root = node("section", "ml-section");
  const repo = input("your-name/support-bot", "", "Hugging Face repository");
  const hidden = checkbox("Private repository", true);
  const go = button("Upload to Hugging Face", notice, async () => {
    const name = repo.value.trim();
    if (!/^[\w.-]+\/[\w.-]+$/.test(name)) throw new Error("write the repository as owner/name");
    const where = hidden.box.checked ? "a private" : "a PUBLIC";
    if (!confirm(`Upload ${version.name} v${version.version} to ${where} repository, ${name}? Anyone with access can download it.`)) return;
    await call("ml.deploy.hub", { id: version.id, repo: name, private: hidden.box.checked });
    notice.say(`Uploaded to https://huggingface.co/${name}`);
    await changed();
  });
  root.append(
    node("h3", "", "5. Share on Hugging Face"),
    node("p", "dev-muted", "Uploads the merged model in safetensors with a model card. Needs a Hugging Face token with write access, saved in Model setup. Check the base model's license first."),
    row(field("Repository", repo), hidden.root, go)
  );
  return root;
}
