// Encrypts values kept in the database with the operating system's keystore.
import { safeStorage } from "electron";

/** Returns null when this computer has no keystore, so callers can refuse. */
function encrypt(value: string): string | null {
  if (!safeStorage.isEncryptionAvailable()) return null;
  return safeStorage.encryptString(value).toString("base64");
}

function decrypt(value: string): string {
  return safeStorage.decryptString(Buffer.from(value, "base64"));
}

export { encrypt, decrypt };
