// Starter projects. Files are written once and never replace existing ones.
import * as fs from "fs";
import * as path from "path";
import type { DevContext, DevHandlers } from "../types";
import { resolveIn } from "../folder";
import { nodeApi } from "./node-api";
import { pythonApi } from "./python-api";
import { react } from "./react";
import type { Template } from "./types";
import { website } from "./website";

const TEMPLATES: Template[] = [react, nodeApi, pythonApi, website];

function safeName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "app";
}

function apply({ project, root }: DevContext, id: string): string[] {
  const template = TEMPLATES.find((t) => t.id === id);
  if (!template) throw new Error("that template does not exist");
  const files = Object.entries(template.files);
  const taken = files.map(([file]) => file).filter((file) => fs.existsSync(resolveIn(root, file)));
  if (taken.length) throw new Error(`this folder already has ${taken.join(", ")}, so nothing was added`);
  for (const [file, content] of files) {
    const abs = resolveIn(root, file);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, content.replaceAll("{{name}}", safeName(project.name)));
  }
  return files.map(([file]) => file);
}

const handlers: DevHandlers = {
  "templates.list": () => TEMPLATES.map(({ id, name, description }) => ({ id, name, description })),
  "templates.apply": (context, { id }) => apply(context, id),
};

export { handlers };
