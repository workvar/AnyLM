// Model development settings, with the Hugging Face token kept encrypted.
import * as fs from "fs";
import { decrypt, encrypt } from "../dev/secrets";
import { paths } from "./paths";

interface MlSettings {
  hfToken?: string;
  /** Folders you added as base models. */
  localModels?: string[];
}

function read(): MlSettings {
  try {
    return JSON.parse(fs.readFileSync(paths.settings(), "utf8"));
  } catch {
    return {};
  }
}

function write(change: Partial<MlSettings>): void {
  fs.writeFileSync(paths.settings(), JSON.stringify({ ...read(), ...change }, null, 2));
}

function hfToken(): string | null {
  const saved = read().hfToken;
  if (!saved) return null;
  try {
    return decrypt(saved);
  } catch {
    return null;
  }
}

function setHfToken(token: string): void {
  if (!token.trim()) return write({ hfToken: undefined });
  const saved = encrypt(token.trim());
  if (!saved) throw new Error("this computer has no keychain to keep the token safe, so it was not saved");
  write({ hfToken: saved });
}

export { read as readSettings, write as writeSettings, hfToken, setHfToken };
