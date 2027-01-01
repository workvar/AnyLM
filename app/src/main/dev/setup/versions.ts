// Asks an installed program for its version.
import * as semver from "semver";
import { run } from "../run";

/** Version of a program, or null when it is not installed. */
async function versionOf(program: string, args = ["--version"], cwd = process.cwd()): Promise<string | null> {
  const windowsScript = process.platform === "win32" && /^(npm|pnpm|yarn)$/.test(program);
  const { code, stdout, stderr } = windowsScript
    ? await run("cmd.exe", ["/c", program, ...args], cwd)
    : await run(program, args, cwd);
  if (code !== 0) return null;
  return semver.coerce(stdout || stderr)?.version || "unknown";
}

/** Whether a version is inside a range. Unreadable ranges count as met. */
function meets(version: string, range: string): boolean {
  if (!semver.validRange(range) || !semver.valid(version)) return true;
  return semver.satisfies(version, range);
}

export { versionOf, meets };
