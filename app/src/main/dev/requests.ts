// API request tester. {{NAME}} is filled in from the project's .env file, so
// keys do not have to be saved with the request.
import type { DevHandlers } from "./types";
import { read } from "./dotenv";

const TIMEOUT_MS = 30_000;
const MAX_BODY = 1024 * 1024;

function fill(root: string, text: string): string {
  const values = new Map([...(read(root, ".env") || []), ...(read(root, ".env.local") || [])]);
  return text.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_whole, name: string) => {
    const value = values.get(name);
    if (value === undefined) throw new Error(`{{${name}}} is not in this project's .env file`);
    return value;
  });
}

function parseHeaders(text: string): Array<[string, string]> {
  return text
    .split(/\r?\n/)
    .filter((line) => line.trim())
    .map((line) => {
      const at = line.indexOf(":");
      if (at < 1) throw new Error(`"${line}" is not a header; write it as Name: value`);
      return [line.slice(0, at).trim(), line.slice(at + 1).trim()];
    });
}

/** Read up to the limit, then stop downloading. */
async function readBody(res: Response): Promise<{ body: Buffer; truncated: boolean }> {
  const parts: Buffer[] = [];
  let size = 0;
  const reader = res.body?.getReader();
  while (reader) {
    const { value, done } = await reader.read();
    if (done) break;
    parts.push(Buffer.from(value));
    size += value.length;
    if (size > MAX_BODY) {
      await reader.cancel();
      return { body: Buffer.concat(parts).subarray(0, MAX_BODY), truncated: true };
    }
  }
  return { body: Buffer.concat(parts), truncated: false };
}

function explain(error: any, url: string): Error {
  if (error.name === "TimeoutError") return new Error(`no reply within ${TIMEOUT_MS / 1000} seconds`);
  const code = error.cause?.code;
  if (code === "ECONNREFUSED") return new Error(`nothing is running at ${new URL(url).host}`);
  if (code === "ENOTFOUND") return new Error(`${new URL(url).host} could not be found`);
  return new Error(error.cause?.message || error.message);
}

async function send(root: string, request: ApiRequest): Promise<ApiResponse> {
  const typed = fill(root, String(request.url || "").trim());
  const url = /^https?:\/\//i.test(typed) ? typed : `http://${typed}`;
  if (!typed || !URL.canParse(url)) throw new Error("enter a full address, such as http://localhost:3000/api");
  const method = String(request.method || "GET").toUpperCase();
  const headers = parseHeaders(fill(root, request.headers || ""));
  const body = ["GET", "HEAD"].includes(method) ? "" : fill(root, request.body || "");
  if (body && !headers.some(([name]) => name.toLowerCase() === "content-type")) {
    headers.push(["Content-Type", /^\s*[{[]/.test(body) ? "application/json" : "text/plain"]);
  }
  const started = Date.now();
  try {
    const res = await fetch(url, {
      method,
      headers,
      body: body || undefined,
      redirect: "manual",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const received = await readBody(res);
    const binary = received.body.subarray(0, 8000).includes(0);
    return {
      status: res.status,
      statusText: res.statusText,
      ms: Date.now() - started,
      size: received.body.length,
      headers: [...res.headers],
      body: binary ? `(${received.body.length} bytes of binary data)` : received.body.toString("utf8"),
      truncated: received.truncated,
    };
  } catch (e) {
    throw explain(e, url);
  }
}

const handlers: DevHandlers = { "api.send": ({ root }, { request }) => send(root, request) };

export { handlers };
