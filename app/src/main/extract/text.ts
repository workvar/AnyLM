// Plain text and source code, in the encodings editors and Excel write.
function startsWith(bytes: Buffer, ...head: number[]): boolean {
  return head.every((b, i) => bytes[i] === b);
}

/** Decode text, or throw when the file is really binary. */
function decodeText(bytes: Buffer): string {
  if (startsWith(bytes, 0xff, 0xfe)) return new TextDecoder("utf-16le").decode(bytes);
  if (startsWith(bytes, 0xfe, 0xff)) return new TextDecoder("utf-16be").decode(bytes);
  if (bytes.subarray(0, 8192).includes(0)) {
    throw new Error("this file type is not supported (it is not a text file)");
  }
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    // Older Windows programs save CSV and text files in this encoding.
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

export { decodeText };
