// Exact versions of everything model development downloads, with checksums
// for the programs, so an install is the same on every computer.

const UV_VERSION = "0.14.0";
const UV_SHA256: Record<string, string> = {
  "aarch64-apple-darwin.tar.gz": "9f29a3f22aff771cb5695eb5e3f77e359177e6d09ea0278b0aa3928ec6b63fb1",
  "x86_64-unknown-linux-gnu.tar.gz": "5ef099434875a9c9178db4c6d058b829f9b0619aaf9258ee38dec848acc216b9",
  "aarch64-unknown-linux-gnu.tar.gz": "8c02faed8eca1fba99194a9ee56c4795ff78d894bb28559cc2898257d7a88fef",
  "x86_64-pc-windows-msvc.zip": "4599e5fcab7f4eb1c1524c2ead0a95f825971b5d32015cdc22477193b4b7e27f",
  "aarch64-pc-windows-msvc.zip": "8499027486706f43a068b484e8ff22cc2eafe84d9207da46de848832544ff404",
};

/** llama.cpp: the GGUF converter (source) and the quantize and server programs. */
const LLAMA_BUILD = "b13665";
const LLAMA_SOURCE_SHA256 = "9027122252ad2776cae16922313b1fb538e5f1ad364a173a1508e0ed20a18254";
const LLAMA_SHA256: Record<string, string> = {
  "macos-arm64.tar.gz": "14bbc8c4fb70ce519b6c3b6483284b8b55bf2faafe376ef278155960573b4fb7",
  "ubuntu-x64.tar.gz": "d1e44bf679332f12a788d4bd10206e906450feccfdfdfe1c046895f321b47b40",
  "ubuntu-arm64.tar.gz": "aa9e7530260006892eace86dabbd4b881f402108525eebbd0729190b499edba7",
  "win-cpu-x64.zip": "9a0ff002897762f7b34addbd3db21062c21d794197024d5fc8156325374348be",
  "win-cpu-arm64.zip": "dbda1b549eb108faabc6aef170dc53f518c5723a5fb234c82358341b2d0838f6",
};

/** The server image deployment bundles build on: llama.cpp, pinned by digest. */
const SERVER_IMAGE =
  "ghcr.io/ggml-org/llama.cpp:server@sha256:70418097fb0c345b461a32359a2ac0273e7bf455180037ee4ebc0952dbe220c2";

const PYTHON_VERSION = "3.12";
const PACKAGES = {
  mlx: ["mlx==0.33.0", "mlx-lm==0.32.2"],
  torch: ["torch==2.16.0", "transformers==5.27.1", "peft==0.22.0", "accelerate==1.16.0", "safetensors==0.8.0"],
  cuda: ["bitsandbytes==0.51.0"],
  /** The GGUF converter also needs gguf-py, installed from the llama.cpp source. */
  export: ["torch==2.16.0", "sentencepiece==0.2.3", "protobuf==7.37.1"],
};

function uvAsset(platform: string, arch: string): string | null {
  const cpu = arch === "arm64" ? "aarch64" : arch === "x64" ? "x86_64" : null;
  if (!cpu) return null;
  const name =
    platform === "darwin" ? `${cpu}-apple-darwin.tar.gz`
    : platform === "linux" ? `${cpu}-unknown-linux-gnu.tar.gz`
    : platform === "win32" ? `${cpu}-pc-windows-msvc.zip`
    : "";
  return UV_SHA256[name] ? name : null;
}

function llamaAsset(platform: string, arch: string): string | null {
  const name =
    platform === "darwin" ? `macos-${arch}.tar.gz`
    : platform === "linux" ? `ubuntu-${arch}.tar.gz`
    : platform === "win32" ? `win-cpu-${arch}.zip`
    : "";
  return LLAMA_SHA256[name] ? name : null;
}

export {
  UV_VERSION, UV_SHA256, LLAMA_BUILD, LLAMA_SOURCE_SHA256, LLAMA_SHA256, SERVER_IMAGE,
  PYTHON_VERSION, PACKAGES, uvAsset, llamaAsset,
};
