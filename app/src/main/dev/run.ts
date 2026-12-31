// Runs a program directly, without a shell, and always resolves.
import { execFile } from "child_process";
import { shellEnv } from "../tools/shell-env";

const TIMEOUT_MS = 30_000;
const MAX_BYTES = 32 * 1024 * 1024;

interface RunResult {
  /** Exit code; null when the program could not be started. */
  code: number | null;
  stdout: string;
  stderr: string;
}

async function run(program: string, args: string[], cwd: string): Promise<RunResult> {
  const env = await shellEnv();
  return new Promise((resolve) => {
    const options = { cwd, env, timeout: TIMEOUT_MS, maxBuffer: MAX_BYTES, windowsHide: true };
    execFile(program, args, options, (error, stdout, stderr) => {
      const code = !error ? 0 : typeof error.code === "number" ? error.code : null;
      resolve({ code, stdout: String(stdout), stderr: String(stderr) });
    });
  });
}

export { run };
