// Thin client for a local Ollama server (default http://127.0.0.1:11434).
//
// Every generation asks for the same context window per model (see
// context-window.ts) and accepts an abort signal, so Stop reaches Ollama.
import { recordCall } from "./usage/record";
import { HOST, info, forget } from "./model-info";
import { windowFor } from "./context-window";

interface GenerateOptions {
  signal?: AbortSignal;
  /** "json", or a JSON schema the reply must match. */
  format?: "json" | Record<string, unknown>;
  /** Base64 images, for vision models. */
  images?: string[];
}

async function status(): Promise<{ ok: boolean; host: string; error?: string }> {
  try {
    const res = await fetch(`${HOST}/api/tags`);
    return { ok: res.ok, host: HOST };
  } catch (e) {
    return { ok: false, host: HOST, error: (e as Error).message };
  }
}

async function listModels(): Promise<string[]> {
  const entries = await listModelEntries();
  return entries.map((m) => m.name);
}

/** Installed models with on-disk size from Ollama `/api/tags`. */
async function listModelEntries(): Promise<{ name: string; size: number }[]> {
  const res = await fetch(`${HOST}/api/tags`);
  if (!res.ok) throw new Error(`Ollama responded ${res.status}`);
  const data = ((await res.json()) as any);
  return (data.models || []).map((m: { name: string; size?: number }) => ({
    name: m.name,
    size: m.size || 0,
  }));
}

// Non-streaming generate, used for summaries, titles, and planning.
async function generate(
  model: string,
  prompt: string,
  options: GenerateOptions = {}
): Promise<string> {
  return (await generateWithUsage(model, prompt, options)).text;
}

// Same as `generate`, but also surfaces token usage so callers inside a chat
// turn (classify / plan) can be metered.
async function generateWithUsage(
  model: string,
  prompt: string,
  { signal, format, images }: GenerateOptions = {}
): Promise<{ text: string; promptTokens: number; completionTokens: number }> {
  const startedAt = Date.now();
  try {
    const result = await generateOnce(model, prompt, { signal, format, images });
    recordCall({ model, kind: "generate", startedAt, ...result });
    return result;
  } catch (e) {
    recordCall({ model, kind: "generate", startedAt, aborted: !!signal?.aborted, error: signal?.aborted ? null : (e as Error).message });
    throw e;
  }
}

async function generateOnce(
  model: string,
  prompt: string,
  { signal, format, images }: GenerateOptions
): Promise<{ text: string; promptTokens: number; completionTokens: number; frame: any }> {
  const res = await fetch(`${HOST}/api/generate`, {
    method: "POST",
    signal,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      prompt,
      stream: false,
      ...(format ? { format } : {}),
      ...(images && images.length ? { images } : {}),
      options: { num_ctx: await windowFor(model) },
    }),
  });
  if (!res.ok) throw new Error(await failure(res));
  const data = ((await res.json()) as any);
  return {
    text: data.response || "",
    promptTokens: data.prompt_eval_count || 0,
    completionTokens: data.eval_count || 0,
    frame: data,
  };
}

/** Ollama explains most failures in the body; the status alone rarely helps. */
async function failure(res: Response): Promise<string> {
  const detail = await res
    .json()
    .then((body: any) => String(body?.error || ""))
    .catch(() => "");
  return `Ollama responded ${res.status}${detail ? `: ${detail}` : ""}`;
}

// Embed one or many strings. Returns an array of vectors (number[][]).
async function embed(model: string, input: string | string[]): Promise<number[][]> {
  const startedAt = Date.now();
  try {
    const res = await fetch(`${HOST}/api/embed`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model, input }),
    });
    if (!res.ok) throw new Error(await failure(res));
    const data = ((await res.json()) as any);
    recordCall({ model, kind: "embed", startedAt, promptTokens: data.prompt_eval_count || 0, frame: data });
    return data.embeddings || [];
  } catch (e) {
    recordCall({ model, kind: "embed", startedAt, error: (e as Error).message });
    throw e;
  }
}

// Pull (download) a model. Calls onProgress({ percent, status }) as it streams.
async function pull(model: string, onProgress: (p: PullProgress) => void = () => {}): Promise<void> {
  const res = await fetch(`${HOST}/api/pull`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model, stream: true }),
  });
  if (!res.ok) throw new Error(`Ollama pull responded ${res.status}`);

  await readFrames(res, (frame) => {
    if (frame.error) throw new Error(frame.error);
    const percent =
      frame.total && frame.completed != null
        ? Math.round((frame.completed / frame.total) * 100)
        : null;
    onProgress({ percent, status: frame.status || "" });
  });
  forget(model);
}

/** One streamed chat piece. Thinking text is for phase detection only — do not show in UI. */
type ChatStreamPiece = { content?: string; thinking?: string };

// Streaming chat. Calls onPiece per chunk with optional content / thinking.
// Returns { text, promptTokens, completionTokens, toolCalls }; counts come from
// Ollama's final stream frame (prompt_eval_count / eval_count) for exact usage
// metering. Pass `tools` (Ollama function schemas) to enable tool calling;
// any tool_calls the model emits are collected into `toolCalls`.
// When `think` is true, Ollama may emit `message.thinking` before content.
// An aborted `signal` ends the call with whatever text had arrived, marked
// `aborted`, rather than throwing: a stopped reply is still a reply.
async function chatStream(
  model: string,
  messages: ChatMessage[],
  onPiece: (piece: ChatStreamPiece) => void,
  tools?: OllamaToolDef[] | null,
  signal?: AbortSignal,
  think?: boolean
): Promise<ChatStreamResult> {
  const result: ChatStreamResult = {
    text: "",
    promptTokens: 0,
    completionTokens: 0,
    toolCalls: [],
  };
  const startedAt = Date.now();
  let firstTokenAt: number | null = null;
  let last: any = null;
  let error: string | null = null;
  const onFirst = (piece: ChatStreamPiece) => {
    firstTokenAt = firstTokenAt || Date.now();
    onPiece(piece);
  };
  try {
    const res = await fetch(`${HOST}/api/chat`, {
      method: "POST",
      signal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        messages,
        stream: true,
        ...(think ? { think: true } : {}),
        ...(tools && tools.length ? { tools } : {}),
        options: { num_ctx: await windowFor(model) },
      }),
    });
    if (!res.ok) throw new Error(await failure(res));
    await readFrames(res, (frame) => {
      if (frame.done) last = frame;
      applyFrame(frame, result, onFirst);
    });
  } catch (e) {
    if (!signal?.aborted) {
      error = (e as Error).message;
      throw e;
    }
    result.aborted = true;
    // Half-received tool calls must not run after a stop.
    result.toolCalls = [];
  } finally {
    recordCall({
      model, kind: "chat", startedAt, firstTokenAt, frame: last, error, aborted: !!result.aborted,
      promptTokens: result.promptTokens, completionTokens: result.completionTokens,
    });
  }
  return result;
}

/** Read newline-delimited JSON frames until the response ends. */
async function readFrames(res: Response, onFrame: (frame: any) => void): Promise<void> {
  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop()!;
    for (const line of lines) if (line.trim()) onFrame(JSON.parse(line));
  }
}

function applyFrame(
  frame: any,
  result: ChatStreamResult,
  onPiece: (piece: ChatStreamPiece) => void
): void {
  // Ollama reports a failure mid-stream as a frame, with a 200 status.
  if (frame.error) throw new Error(`Ollama: ${frame.error}`);
  const thinking = frame.message?.thinking || "";
  const content = frame.message?.content || "";
  if (thinking || content) {
    result.text += content;
    onPiece({ ...(thinking ? { thinking } : {}), ...(content ? { content } : {}) });
  }
  if (Array.isArray(frame.message?.tool_calls)) {
    result.toolCalls.push(...frame.message.tool_calls);
  }
  if (frame.done) {
    result.promptTokens = frame.prompt_eval_count || 0;
    result.completionTokens = frame.eval_count || 0;
  }
}

// Delete a model. Returns a promise that resolves when deletion is complete.
async function deleteModel(model: string): Promise<boolean> {
  const res = await fetch(`${HOST}/api/delete`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model }),
  });
  if (!res.ok) throw new Error(`Ollama delete responded ${res.status}`);
  forget(model);
  return true;
}

export {
  status,
  listModels,
  listModelEntries,
  info,
  generate,
  generateWithUsage,
  embed,
  chatStream,
  pull,
  deleteModel,
  HOST,
};

