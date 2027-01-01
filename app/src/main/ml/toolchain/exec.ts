// Runs a setup command to the end, however long it takes, passing each line
// of its output on as progress.
import { spawn } from "child_process";
import { shellEnv } from "../../tools/shell-env";

interface Exec {
  done: Promise<void>;
  stop(): void;
}

function exec(program: string, args: string[], extraEnv: Record<string, string>, onLine: (line: string) => void): Exec {
  let child: ReturnType<typeof spawn> | null = null;
  let stopped = false;
  const done = (async () => {
    const env = { ...(await shellEnv()), ...extraEnv };
    await new Promise<void>((resolve, reject) => {
      const proc = spawn(program, args, { env, windowsHide: true });
      child = proc;
      let tail = "";
      const take = (chunk: Buffer) => {
        const text = chunk.toString("utf8");
        tail = (tail + text).slice(-4000);
        for (const line of text.split(/\r?\n|\r/)) if (line.trim()) onLine(line.trim());
      };
      proc.stdout!.on("data", take);
      proc.stderr!.on("data", take);
      proc.on("error", reject);
      proc.on("close", (code) => {
        if (stopped) reject(new Error("stopped"));
        else if (code === 0) resolve();
        else reject(new Error(tail.trim().split("\n").slice(-4).join("\n") || `${program} stopped with code ${code}`));
      });
    });
  })();
  return {
    done,
    stop() {
      stopped = true;
      child?.kill();
    },
  };
}

export { exec };
