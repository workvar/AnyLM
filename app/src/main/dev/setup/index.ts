// Setup check: is everything this project needs installed and configured?
import * as fs from "fs";
import * as path from "path";
import type { DevHandlers } from "../types";
import { checkEnv } from "./env";
import { checkJavaScript } from "./node";
import { checkPython } from "./python";
import { versionOf } from "./versions";

/** Other tools a project needs, judged by the files in it. */
const TOOLS: Array<{ title: string; files: string[]; program: string; args?: string[] }> = [
  { title: "Go", files: ["go.mod"], program: "go", args: ["version"] },
  { title: "Rust", files: ["Cargo.toml"], program: "cargo" },
  { title: "Java", files: ["pom.xml", "build.gradle", "build.gradle.kts"], program: "java", args: ["-version"] },
  { title: "Ruby", files: ["Gemfile"], program: "ruby" },
  { title: "PHP", files: ["composer.json"], program: "php" },
  {
    title: "Docker",
    files: ["Dockerfile", "docker-compose.yml", "docker-compose.yaml", "compose.yml", "compose.yaml"],
    program: "docker",
  },
  { title: "Make", files: ["Makefile"], program: "make" },
];

async function checkTools(root: string): Promise<SetupCheck[]> {
  const needed = TOOLS.filter((tool) => tool.files.some((file) => fs.existsSync(path.join(root, file))));
  return Promise.all(
    needed.map(async ({ title, program, args }): Promise<SetupCheck> => {
      const version = await versionOf(program, args);
      return version
        ? { title, level: "ok", detail: version === "unknown" ? "Installed" : `Version ${version}` }
        : { title, level: "fail", detail: "Not installed, or not on your PATH." };
    })
  );
}

async function checkGit(root: string): Promise<SetupCheck> {
  const version = await versionOf("git");
  if (!version) return { title: "Git", level: "warn", detail: "Not installed, or not on your PATH." };
  if (!fs.existsSync(path.join(root, ".git"))) {
    return { title: "Git", level: "warn", detail: "This folder is not a repository yet.", fix: "git init" };
  }
  return { title: "Git", level: "ok", detail: `Version ${version}` };
}

const handlers: DevHandlers = {
  "setup.check": async ({ root }) => {
    const groups = await Promise.all([
      checkJavaScript(root),
      checkPython(root),
      checkTools(root),
      checkGit(root).then((check) => [check]),
    ]);
    return [...groups.flat(), ...checkEnv(root)];
  },
};

export { handlers };
