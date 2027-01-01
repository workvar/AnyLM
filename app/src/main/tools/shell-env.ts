// The PATH commands should run with.
//
// An app opened from the Dock or a launcher does not inherit the PATH set up
// in the user's shell profile, so npm, node, python and git from Homebrew or
// nvm would be "not found". Ask the login shell once and keep the answer.
import { execFile } from "child_process";
import * as os from "os";
import * as path from "path";

const PROBE_TIMEOUT_MS = 5000;
const MARK = "__ANYLM_PATH__";

let cached: Promise<string> | null = null;

function fallbackPath(): string {
  const extra = ["/opt/homebrew/bin", "/usr/local/bin", path.join(os.homedir(), ".local/bin")];
  const current = (process.env.PATH || "").split(path.delimiter).filter(Boolean);
  return [...new Set([...current, ...extra])].join(path.delimiter);
}

function probe(): Promise<string> {
  return new Promise((resolve) => {
    const shell = process.env.SHELL || "/bin/sh";
    const script = `printf '%s' "${MARK}$PATH${MARK}"`;
    execFile(shell, ["-ilc", script], { timeout: PROBE_TIMEOUT_MS }, (_err, stdout) => {
      // The profile may print its own text, so only trust what is marked.
      const found = String(stdout || "").split(MARK)[1];
      resolve(found || fallbackPath());
    });
  });
}

/** Environment for a command, with the user's own PATH. */
async function shellEnv(): Promise<NodeJS.ProcessEnv> {
  if (process.platform === "win32") return process.env;
  if (!cached) cached = probe();
  return { ...process.env, PATH: await cached };
}

export { shellEnv };
