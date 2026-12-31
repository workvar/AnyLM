// Compares .env with the example file that lists what it should hold.
// Only the names of missing keys are reported, never values.
import { read } from "../dotenv";

const EXAMPLES = [".env.example", ".env.sample", ".env.template"];
const FILES = [".env", ".env.local"];

function checkEnv(root: string): SetupCheck[] {
  const title = "Environment file";
  const example = EXAMPLES.find((file) => read(root, file));
  if (!example) return [];
  const wanted = read(root, example)!;
  const files = FILES.filter((file) => read(root, file));
  if (!files.length) {
    const fix = process.platform === "win32" ? `copy ${example} .env` : `cp ${example} .env`;
    return [{ title, level: "fail", detail: `There is no .env file. Start from ${example}.`, fix }];
  }
  const values = new Map(files.flatMap((file) => [...read(root, file)!]));
  const missing = [...wanted.keys()].filter((key) => !values.has(key));
  // A key left empty in the example is one the developer has to fill in.
  const empty = [...wanted].filter(([key, value]) => !value && values.get(key) === "").map(([key]) => key);
  if (missing.length) return [{ title, level: "fail", detail: `Missing keys: ${missing.join(", ")}` }];
  if (empty.length) return [{ title, level: "warn", detail: `Empty keys: ${empty.join(", ")}` }];
  return [{ title, level: "ok", detail: `All ${wanted.size} keys from ${example} are set.` }];
}

export { checkEnv };
