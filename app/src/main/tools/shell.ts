// Runs shell commands for the model: in the chat's folder, with a time limit
// long enough for builds and tests, and killable as a whole process group so
// Stop also ends whatever the command started.
import { spawn, type ChildProcess } from "child_process";
import * as os from "os";
import { createOutputBuffer } from "./output-buffer";
import { shellEnv } from "./shell-env";

const DEFAULT_TIMEOUT_S = 120;
const MAX_TIMEOUT_S = 600;
// How long to wait for the last output after the shell itself has exited. A
// command that leaves something running in the background never closes it.
const DRAIN_MS = 500;
const KILL_GRACE_MS = 2000;
const POSIX = process.platform !== "win32";

interface ShellOptions {
  cwd?: string | null;
  timeoutSeconds?: unknown;
  signal?: AbortSignal;
}

/** Process groups that may still be running, ended when the app quits. */
const groups = new Set<number>();

function clampTimeout(value: unknown): number {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n) || n <= 0) return DEFAULT_TIMEOUT_S;
  return Math.min(n, MAX_TIMEOUT_S);
}

function signalGroup(pid: number, signal: NodeJS.Signals): void {
  try {
    process.kill(-pid, signal);
  } catch {
    groups.delete(pid); // the whole group is gone
  }
}

function killTree(child: ChildProcess): void {
  if (!child.pid) return;
  if (!POSIX) {
    spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], { windowsHide: true });
    return;
  }
  const pid = child.pid;
  signalGroup(pid, "SIGTERM");
  setTimeout(() => signalGroup(pid, "SIGKILL"), KILL_GRACE_MS).unref();
}

function killAll(): void {
  for (const pid of groups) signalGroup(pid, "SIGTERM");
}

function describeEnd(
  reason: "timeout" | "stopped" | null,
  code: number | null,
  seconds: number
): string {
  if (reason === "timeout") {
    return `(stopped after the ${seconds} second limit; pass timeout_seconds for longer, up to ${MAX_TIMEOUT_S})`;
  }
  if (reason === "stopped") return "(stopped by the user)";
  return code ? `(exit code ${code})` : "";
}

/** Run a command and return its output, with how it ended when not cleanly. */
async function runShell(command: string, options: ShellOptions = {}): Promise<string> {
  if (!command.trim()) return "Error: command required";
  const { signal } = options;
  const env = await shellEnv();
  if (signal?.aborted) return describeEnd("stopped", null, 0);
  const seconds = clampTimeout(options.timeoutSeconds);

  return new Promise((resolve) => {
    const output = createOutputBuffer();
    let reason: "timeout" | "stopped" | null = null;
    let settled = false;

    const child = spawn(command, {
      shell: true,
      cwd: options.cwd || os.homedir(),
      env,
      detached: POSIX, // its own process group, so the group can be killed
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
    });
    if (POSIX && child.pid) groups.add(child.pid);

    const stop = (why: "timeout" | "stopped") => {
      reason = reason || why;
      killTree(child);
    };
    const onAbort = () => stop("stopped");
    const timer = setTimeout(() => stop("timeout"), seconds * 1000);
    signal?.addEventListener("abort", onAbort, { once: true });

    const finish = (text: string) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
      resolve(text);
    };
    const finishWith = (code: number | null) => {
      const parts = [output.text(), describeEnd(reason, code, seconds)].filter(Boolean);
      finish(parts.join("\n") || "(no output)");
    };

    // Keep reading after the call has returned: a background process would
    // otherwise fail the next time it writes.
    child.stdout?.setEncoding("utf8").on("data", (d: string) => output.add(d));
    child.stderr?.setEncoding("utf8").on("data", (d: string) => output.add(d));
    child.on("error", (e) => finish(`Error: ${e.message}`));
    child.on("close", (code) => {
      if (child.pid) groups.delete(child.pid);
      finishWith(code);
    });
    child.on("exit", (code) => setTimeout(() => finishWith(code), DRAIN_MS));
  });
}

/** Start something that should outlive the call, such as a desktop app. */
function launch(command: string): Promise<string> {
  return new Promise((resolve) => {
    const child = spawn(command, { shell: true, stdio: "ignore", detached: POSIX });
    child.on("error", (e) => resolve(`Error: ${e.message}`));
    child.on("exit", (code) => resolve(code ? `Error: exit code ${code}` : ""));
    child.unref();
  });
}

export { runShell, launch, killAll, clampTimeout };
