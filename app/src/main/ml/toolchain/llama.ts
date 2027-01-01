// llama.cpp, which turns a trained model into GGUF, shrinks it, and serves it
// with an OpenAI-compatible API.
import * as fs from "fs";
import * as path from "path";
import { download } from "../download";
import { paths } from "../paths";
import { LLAMA_BUILD, LLAMA_SHA256, LLAMA_SOURCE_SHA256, llamaAsset } from "../pins";
import { findIn, unpack } from "./uv";

type Step = (text: string) => void;

const sourceDir = () => path.join(paths.llama(), `source-${LLAMA_BUILD}`);
const binDir = () => path.join(paths.llama(), `bin-${LLAMA_BUILD}`);
const exeName = (name: string) => (process.platform === "win32" ? `${name}.exe` : name);

async function fetchAndUnpack(url: string, sha256: string, into: string, label: string, step: Step): Promise<void> {
  const temp = fs.mkdtempSync(path.join(paths.cache(), "llama-"));
  try {
    const archive = path.join(temp, path.basename(new URL(url).pathname) || "archive");
    await download(url, archive, sha256, (done, total) => step(`Downloading ${label} (${total ? Math.round((done / total) * 100) : Math.round(done / 1e6) + " MB"}${total ? "%" : ""})`));
    const out = `${into}.part`;
    fs.rmSync(out, { recursive: true, force: true });
    fs.mkdirSync(out, { recursive: true });
    await unpack(archive, out);
    fs.renameSync(out, into);
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
}

/** The converter script and gguf-py, from the llama.cpp source. */
async function ensureConverter(step: Step): Promise<{ script: string; ggufPy: string }> {
  if (!fs.existsSync(sourceDir())) {
    const url = `https://codeload.github.com/ggml-org/llama.cpp/tar.gz/refs/tags/${LLAMA_BUILD}`;
    await fetchAndUnpack(url, LLAMA_SOURCE_SHA256, sourceDir(), "the GGUF converter", step);
  }
  const root = path.join(sourceDir(), `llama.cpp-${LLAMA_BUILD}`);
  return { script: path.join(root, "convert_hf_to_gguf.py"), ggufPy: path.join(root, "gguf-py") };
}

function binariesReady(): boolean {
  return fs.existsSync(binDir()) && !!findIn(binDir(), exeName("llama-quantize"));
}

/** llama-quantize and llama-server, built by llama.cpp for this system. */
async function ensureBinaries(step: Step): Promise<{ quantize: string; server: string }> {
  const asset = llamaAsset(process.platform, process.arch);
  if (!asset) throw new Error(`llama.cpp has no ready-made build for ${process.platform} ${process.arch}. Export as f16 or q8_0, or serve with Ollama.`);
  if (!binariesReady()) {
    const url = `https://github.com/ggml-org/llama.cpp/releases/download/${LLAMA_BUILD}/llama-${LLAMA_BUILD}-bin-${asset}`;
    await fetchAndUnpack(url, LLAMA_SHA256[asset], binDir(), "llama.cpp", step);
  }
  const quantize = findIn(binDir(), exeName("llama-quantize"));
  const server = findIn(binDir(), exeName("llama-server"));
  if (!quantize || !server) throw new Error("the llama.cpp download did not contain its programs");
  if (process.platform !== "win32") for (const exe of [quantize, server]) fs.chmodSync(exe, 0o755);
  return { quantize, server };
}

/** Where the shared libraries of the llama.cpp programs are. */
function libraryEnv(exe: string): Record<string, string> {
  const dir = path.dirname(exe);
  if (process.platform === "linux") return { LD_LIBRARY_PATH: dir };
  if (process.platform === "darwin") return { DYLD_LIBRARY_PATH: dir };
  return {};
}

export { ensureConverter, ensureBinaries, binariesReady, libraryEnv };
