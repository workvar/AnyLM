// Downloads a file, following redirects, and checks it against a checksum.
import { createHash } from "crypto";
import * as fs from "fs";
import * as https from "https";

type Progress = (done: number, total: number) => void;

function fetchTo(url: string, dest: string, onProgress: Progress, depth = 0): Promise<string> {
  return new Promise((resolve, reject) => {
    if (depth > 6) return reject(new Error("too many redirects"));
    https
      .get(url, { headers: { "User-Agent": "AnyLM" } }, (res) => {
        const status = res.statusCode || 0;
        if (status >= 300 && status < 400 && res.headers.location) {
          res.resume();
          return resolve(fetchTo(new URL(res.headers.location, url).toString(), dest, onProgress, depth + 1));
        }
        if (status !== 200) {
          res.resume();
          return reject(new Error(`download failed with HTTP ${status}`));
        }
        const total = Number(res.headers["content-length"] || 0);
        const hash = createHash("sha256");
        const file = fs.createWriteStream(dest);
        let done = 0;
        res.on("data", (chunk: Buffer) => {
          hash.update(chunk);
          done += chunk.length;
          onProgress(done, total);
        });
        res.pipe(file);
        file.on("finish", () => file.close(() => resolve(hash.digest("hex"))));
        file.on("error", reject);
        res.on("error", reject);
      })
      .on("error", reject);
  });
}

/** Saves `url` at `dest`, or fails and leaves nothing when the checksum differs. */
async function download(url: string, dest: string, sha256: string, onProgress: Progress = () => {}): Promise<void> {
  const part = `${dest}.part`;
  try {
    const digest = await fetchTo(url, part, onProgress);
    if (digest !== sha256) throw new Error("the downloaded file did not match its checksum, so it was not used");
    fs.renameSync(part, dest);
  } finally {
    fs.rmSync(part, { force: true });
  }
}

function sha256Of(file: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = createHash("sha256");
    fs.createReadStream(file)
      .on("data", (chunk) => hash.update(chunk))
      .on("end", () => resolve(hash.digest("hex")))
      .on("error", reject);
  });
}

export { download, sha256Of };
