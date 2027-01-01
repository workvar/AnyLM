// Converts a model to GGUF, the file Ollama and llama.cpp run, and shrinks it.
import * as fs from "fs";
import * as path from "path";
import type { DevContext } from "../../dev/types";
import { withJob, type JobHandle } from "../jobs";
import { paths, pythonExe } from "../paths";
import { change, getVersion } from "../registry";
import { exec } from "../toolchain/exec";
import { ensureExport } from "../toolchain/env";
import { ensureBinaries, ensureConverter, libraryEnv } from "../toolchain/llama";
import { mergedFolder } from "./merge";

/** What the converter writes directly; the rest go through llama-quantize. */
const DIRECT: GgufQuant[] = ["f16", "q8_0"];
const QUANTIZE_TYPE: Record<string, string> = { q4_k_m: "Q4_K_M", q5_k_m: "Q5_K_M" };

async function convert(source: string, out: string, quant: GgufQuant, job: JobHandle): Promise<void> {
  const { script, ggufPy } = await ensureConverter((t) => job.update(t));
  await ensureExport(ggufPy, (t) => job.update(t), job.onStop);
  job.update(`Converting to GGUF (${quant})`);
  const run = exec(pythonExe(), [script, source, "--outfile", out, "--outtype", quant], { PYTHONNOUSERSITE: "1" }, (line) => {
    if (/Writing|tensor|INFO/.test(line)) job.update(`Converting to GGUF: ${line.slice(0, 120)}`);
  });
  job.onStop(run.stop);
  await run.done.catch((e: Error) => {
    if (/not supported|not recognized|NotImplementedError/i.test(e.message)) {
      throw new Error(`llama.cpp cannot convert this model's architecture or tokenizer yet: ${e.message.split("\n").pop()}`);
    }
    throw e;
  });
}

/** The GGUF file of a version, made now if it does not exist yet. */
async function ggufFor(ctx: DevContext, id: string, quant: GgufQuant, job: JobHandle): Promise<MlExport> {
  const version = getVersion(ctx.project.id, id);
  const existing = version.exports.find((x) => x.quant === quant && fs.existsSync(x.path));
  if (existing) return existing;
  {
    const source = await mergedFolder(ctx.project.id, id, version, job);
    const folder = paths.work(ctx.project.id, "models", id);
    const file = (q: string) => path.join(folder, `${version.name.replace(/[^\w.-]+/g, "-")}-v${version.version}-${q}.gguf`);
    if (DIRECT.includes(quant)) {
      await convert(source, file(quant), quant, job);
    } else {
      const f16 = file("f16");
      if (!fs.existsSync(f16)) await convert(source, f16, "f16", job);
      const { quantize } = await ensureBinaries((t) => job.update(t));
      job.update(`Shrinking to ${QUANTIZE_TYPE[quant]}`);
      const run = exec(quantize, [f16, file(quant), QUANTIZE_TYPE[quant]], libraryEnv(quantize), () => {});
      job.onStop(run.stop);
      await run.done;
    }
    const made: MlExport = { quant, path: file(quant), bytes: fs.statSync(file(quant)).size, at: new Date().toISOString() };
    change(ctx.project.id, id, (v) => ({ exports: [...v.exports.filter((x) => x.quant !== quant), made] }));
    return made;
  }
}

function exportGguf(ctx: DevContext, id: string, quant: GgufQuant): Promise<MlExport> {
  const version = getVersion(ctx.project.id, id);
  return withJob("export", `Exporting ${version.name} v${version.version}`, ctx.project.id, (job) => ggufFor(ctx, id, quant, job));
}

export { exportGguf, ggufFor };
