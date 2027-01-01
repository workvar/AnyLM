// Runs one of the bundled Python scripts in the app's own environment. The
// script reads a JSON config and writes one JSON event per line.
import { spawn } from "child_process";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { shellEnv } from "../tools/shell-env";
import { paths, pythonExe, scripts } from "./paths";
import { hfToken } from "./settings";

interface ScriptEvent {
  event: string;
  [key: string]: any;
}

interface ScriptRun {
  /** Resolves with every event once the script exits cleanly. */
  done: Promise<ScriptEvent[]>;
  /** Asks the script to save and stop; it exits on its own. */
  stop(): void;
}

const KEEP_LINES = 40;

async function environment(): Promise<NodeJS.ProcessEnv> {
  const token = hfToken();
  return {
    ...(await shellEnv()),
    PYTHONUNBUFFERED: "1",
    PYTHONNOUSERSITE: "1",
    PYTHONIOENCODING: "utf-8",
    TOKENIZERS_PARALLELISM: "false",
    HF_HUB_DISABLE_TELEMETRY: "1",
    HF_HOME: path.join(paths.cache(), "huggingface"),
    ...(token ? { HF_TOKEN: token } : {}),
  };
}

function lastLines(text: string): string {
  return text.split("\n").filter((line) => line.trim() && !/Warning|warn\(/.test(line)).slice(-6).join("\n");
}

function runScript(script: string, config: object, onEvent: (e: ScriptEvent) => void = () => {}): ScriptRun {
  const configFile = path.join(os.tmpdir(), `anylm-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}.json`);
  fs.writeFileSync(configFile, JSON.stringify(config));
  let child: ReturnType<typeof spawn> | null = null;
  const done = (async () => {
    if (!fs.existsSync(pythonExe())) throw new Error("the training tools are not installed yet. Install them in Model setup.");
    const env = await environment();
    return new Promise<ScriptEvent[]>((resolve, reject) => {
      const events: ScriptEvent[] = [];
      let buffer = "";
      let stderr = "";
      const proc = spawn(pythonExe(), [path.join(scripts(), script), configFile], { cwd: scripts(), env, windowsHide: true });
      child = proc;
      proc.stdout!.on("data", (chunk: Buffer) => {
        buffer += chunk.toString("utf8");
        const lines = buffer.split("\n");
        buffer = lines.pop()!;
        for (const line of lines) {
          if (!line.startsWith("{")) continue;
          try {
            const event = JSON.parse(line) as ScriptEvent;
            events.push(event);
            onEvent(event);
          } catch {
            // A library printed something that only looks like JSON.
          }
        }
      });
      proc.stderr!.on("data", (chunk: Buffer) => {
        stderr = (stderr + chunk.toString("utf8")).split("\n").slice(-KEEP_LINES).join("\n");
      });
      proc.on("error", reject);
      proc.on("close", (code) => {
        fs.rmSync(configFile, { force: true });
        const failure = events.find((e) => e.event === "error");
        if (failure) reject(new Error(failure.text));
        else if (code !== 0) reject(new Error(lastLines(stderr) || `the script stopped with code ${code}`));
        else resolve(events);
      });
    });
  })();
  return {
    done,
    stop: () => {
      child?.kill("SIGTERM");
    },
  };
}

export { runScript };
export type { ScriptEvent };
