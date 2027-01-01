// uv, which installs Python and the training packages without touching any
// Python you already have.
import * as fs from "fs";
import * as path from "path";
import { download } from "../download";
import { paths } from "../paths";
import { UV_SHA256, UV_VERSION, uvAsset } from "../pins";
import { exec } from "./exec";

function uvExe(): string {
  return path.join(paths.bin(), process.platform === "win32" ? "uv.exe" : "uv");
}

async function unpack(archive: string, into: string): Promise<void> {
  // tar reads .tar.gz everywhere and .zip on Windows 10 and later.
  await exec("tar", ["-xf", archive, "-C", into], {}, () => {}).done;
}

/** Finds the uv program in an unpacked release, wherever it sits. */
function findIn(folder: string, name: string): string | null {
  for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
    const full = path.join(folder, entry.name);
    if (entry.isFile() && entry.name === name) return full;
    if (entry.isDirectory()) {
      const found = findIn(full, name);
      if (found) return found;
    }
  }
  return null;
}

async function ensureUv(onProgress: (text: string) => void): Promise<string> {
  const exe = uvExe();
  if (fs.existsSync(exe)) return exe;
  const asset = uvAsset(process.platform, process.arch);
  if (!asset) throw new Error(`training is not available on ${process.platform} ${process.arch}`);
  const temp = fs.mkdtempSync(path.join(paths.cache(), "uv-"));
  try {
    const archive = path.join(temp, `uv-${asset}`);
    const url = `https://github.com/astral-sh/uv/releases/download/${UV_VERSION}/uv-${asset}`;
    await download(url, archive, UV_SHA256[asset], (done, total) =>
      onProgress(`Downloading the Python installer (${total ? Math.round((done / total) * 100) : 0}%)`)
    );
    await unpack(archive, temp);
    const found = findIn(temp, path.basename(exe));
    if (!found) throw new Error("the Python installer archive did not contain uv");
    fs.copyFileSync(found, exe);
    fs.chmodSync(exe, 0o755);
    return exe;
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
}

/** Settings that keep uv's Python and cache inside AnyLM's own folder. */
function uvEnv(): Record<string, string> {
  return {
    UV_PYTHON_INSTALL_DIR: paths.python(),
    UV_CACHE_DIR: path.join(paths.cache(), "uv"),
    UV_NO_CONFIG: "1",
    UV_PYTHON_PREFERENCE: "only-managed",
  };
}

export { ensureUv, uvEnv, unpack, findIn };
