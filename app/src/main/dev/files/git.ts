// Branch and changed files, for the explorer and the status bar.
import { run } from "../run";

/** Porcelain codes, reduced to what the explorer shows. */
function letterOf(code: string): GitLetter {
  if (code === "??" || code.includes("A")) return "U";
  if (code.includes("D")) return "D";
  return "M";
}

async function status(root: string): Promise<GitStatus> {
  const none: GitStatus = { branch: null, files: {} };
  // --relative paths: the project may be a folder inside a larger repository.
  const prefix = await run("git", ["rev-parse", "--show-prefix"], root);
  if (prefix.code !== 0) return none;
  const inside = prefix.stdout.trim();
  const result = await run("git", ["status", "--porcelain=v1", "-z", "-b", "-uall", "--", "."], root);
  if (result.code !== 0) return none;
  const parts = result.stdout.split("\0").filter(Boolean);
  const head = parts.shift() || "";
  const branch = /^## (?:No commits yet on )?(.+?)(?:\.\.\.|$)/.exec(head)?.[1] || null;
  const files: GitStatus["files"] = {};
  for (let i = 0; i < parts.length; i++) {
    const code = parts[i].slice(0, 2);
    const path = parts[i].slice(3);
    if (path.startsWith(inside)) files[path.slice(inside.length)] = letterOf(code);
    if (/[RC]/.test(code)) i++; // the next part is the old name
  }
  return { branch, files };
}

export { status };
