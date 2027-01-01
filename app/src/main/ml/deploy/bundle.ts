// Writes a deployment bundle into the project: the model file, a Modelfile,
// a Dockerfile for an OpenAI-compatible server, and a model card.
import * as fs from "fs";
import * as path from "path";
import { pathSlug } from "../../path-slug";
import { card, compose, dockerfile, modelfile, smokeTest, type BundleInfo } from "./bundle-files";

function writeBundle(root: string, info: Omit<BundleInfo, "name">, gguf: string): string {
  const name = pathSlug(`${info.version.name}-v${info.version.version}`, "model").toLowerCase();
  const folder = `deploy/${name}`;
  const dir = path.join(root, folder);
  fs.mkdirSync(dir, { recursive: true });
  const full = { ...info, name };
  const files: Record<string, string> = {
    "Modelfile": modelfile(full),
    "Dockerfile": dockerfile(full),
    "docker-compose.yml": compose(full),
    "smoke-test.sh": smokeTest(full),
    "README.md": card(full),
    ".gitignore": "# The model file is large; keep it out of git, or use Git LFS.\nmodel.gguf\n",
    ".dockerignore": "*\n!model.gguf\n",
  };
  for (const [file, text] of Object.entries(files)) fs.writeFileSync(path.join(dir, file), text);
  fs.chmodSync(path.join(dir, "smoke-test.sh"), 0o755);
  fs.copyFileSync(gguf, path.join(dir, "model.gguf"));
  return folder;
}

export { writeBundle };
