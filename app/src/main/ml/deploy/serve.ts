// Serves a GGUF file on this computer with llama-server: an OpenAI-compatible
// API other apps can call while you test the model.
import { spawn, type ChildProcess } from "child_process";
import { libraryEnv } from "../toolchain/llama";

let server: { proc: ChildProcess; state: MlServer } | null = null;

async function waitForHealth(address: string, proc: ChildProcess): Promise<void> {
  for (let i = 0; i < 120; i++) {
    if (proc.exitCode !== null) throw new Error("the server stopped while starting");
    try {
      const res = await fetch(`${address}/health`);
      if (res.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("the server did not start within a minute");
}

async function startServer(exe: string, gguf: string, modelId: string, port: number): Promise<MlServer> {
  stopServer();
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error("choose a port from 1024 to 65535");
  const address = `http://127.0.0.1:${port}`;
  const proc = spawn(exe, ["-m", gguf, "--host", "127.0.0.1", "--port", String(port), "--jinja"], {
    env: { ...process.env, ...libraryEnv(exe) },
    windowsHide: true,
  });
  let output = "";
  proc.stderr?.on("data", (c: Buffer) => (output = (output + c.toString()).slice(-2000)));
  proc.stdout?.on("data", () => {});
  server = { proc, state: { modelId, address, port } };
  proc.on("exit", () => {
    if (server?.proc === proc) server = null;
  });
  try {
    await waitForHealth(address, proc);
  } catch (e) {
    stopServer();
    const reason = /address already in use|bind/i.test(output) ? `port ${port} is already in use` : (e as Error).message;
    throw new Error(reason);
  }
  return server.state;
}

function stopServer(): boolean {
  if (!server) return false;
  server.proc.kill();
  server = null;
  return true;
}

const serverState = (): MlServer | null => server?.state || null;

export { startServer, stopServer, serverState };
