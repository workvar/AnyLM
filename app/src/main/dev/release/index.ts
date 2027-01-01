// Release helper: version number, changelog, commit and tag, and builds.
// Everything stays on this computer; nothing is pushed or published.
import * as fs from "fs";
import * as path from "path";
import * as semver from "semver";
import { runShell } from "../../tools/shell";
import type { DevHandlers } from "../types";
import { readJson, readText, resolveIn } from "../folder";
import { run } from "../run";
import { addToChangelog, draftNotes } from "./notes";
import { findVersion, writeVersion } from "./version";

const CHANGELOG = "CHANGELOG.md";
const LOCKFILE = "package-lock.json";
const BUILD_SECONDS = 600;

async function git(root: string, ...args: string[]): Promise<string> {
  const { code, stdout, stderr } = await run("git", args, root);
  if (code !== 0) throw new Error(stderr.trim() || "git could not be run");
  return stdout.trim();
}

async function plan(root: string): Promise<ReleasePlan> {
  const found = findVersion(root);
  const version = found && semver.valid(found.version) ? found.version : null;
  const next = (bump: ReleaseBump) => semver.inc(version || "0.0.0", bump)!;
  const result: ReleasePlan = {
    version,
    versionFile: version ? found!.file : null,
    next: { major: next("major"), minor: next("minor"), patch: next("patch") },
    lastTag: null,
    commits: 0,
    notes: "",
    scripts: Object.keys(readJson(root, "package.json")?.scripts || {}).filter((s) =>
      /build|dist|pack|release/i.test(s)
    ),
    problem: version ? null : "No version number was found in package.json, pyproject.toml or Cargo.toml.",
  };
  if (!fs.existsSync(path.join(root, ".git"))) {
    result.problem ||= "This folder is not a git repository, so there are no commits to draft notes from.";
    return result;
  }
  result.lastTag = await git(root, "describe", "--tags", "--abbrev=0").catch(() => null);
  const range = result.lastTag ? [`${result.lastTag}..HEAD`] : [];
  // Fails in a repository without commits, which simply has no notes.
  const log = await git(root, "log", "--no-merges", "--format=%s", ...range).catch(() => "");
  const subjects = log.split("\n").filter(Boolean);
  result.commits = subjects.length;
  result.notes = draftNotes(subjects);
  return result;
}

function checkedVersion(version: string): string {
  if (!semver.valid(version)) throw new Error(`"${version}" is not a version number such as 1.2.0`);
  return version;
}

function apply(root: string, version: string, notes: string): string[] {
  const found = findVersion(root);
  if (!found) throw new Error("no version number was found to change");
  if (!notes.trim()) throw new Error("write the release notes first");
  writeVersion(root, found.file, checkedVersion(version));
  const changed = [found.file];
  const lock = found.file === "package.json" ? readJson(root, LOCKFILE) : null;
  if (lock) {
    lock.version = version;
    if (lock.packages?.[""]) lock.packages[""].version = version;
    fs.writeFileSync(resolveIn(root, LOCKFILE), `${JSON.stringify(lock, null, 2)}\n`);
    changed.push(LOCKFILE);
  }
  const changelog = addToChangelog(readText(root, CHANGELOG), version, notes);
  fs.writeFileSync(resolveIn(root, CHANGELOG), changelog);
  return [...changed, CHANGELOG];
}

/** Commit only the release files, then tag that commit. */
async function tag(root: string, version: string): Promise<string> {
  const name = `v${checkedVersion(version)}`;
  const found = findVersion(root);
  if (found?.version !== version) throw new Error(`write version ${version} to the files first`);
  if (await git(root, "tag", "--list", name)) throw new Error(`the tag ${name} already exists`);
  const files = [found.file, LOCKFILE, CHANGELOG].filter((f) => fs.existsSync(path.join(root, f)));
  await git(root, "add", "--", ...files);
  const staged = await git(root, "diff", "--cached", "--name-only", "--", ...files);
  if (staged) await git(root, "commit", "-m", `Release ${name}`, "--", ...files);
  await git(root, "tag", "-a", name, "-m", `Release ${name}`);
  return name;
}

function build(root: string, script: string): Promise<string> {
  if (!readJson(root, "package.json")?.scripts?.[script]) throw new Error("that script is not in package.json");
  if (!/^[\w:.-]+$/.test(script)) throw new Error("that script name cannot be run from here");
  return runShell(`npm run ${script}`, { cwd: root, timeoutSeconds: BUILD_SECONDS });
}

const handlers: DevHandlers = {
  "release.plan": ({ root }) => plan(root),
  "release.apply": ({ root }, { version, notes }) => apply(root, version, String(notes || "")),
  "release.tag": ({ root }, { version }) => tag(root, version),
  "release.build": ({ root }, { script }) => build(root, script),
};

export { handlers };
