"use client";

import { useRef, useState } from "react";

/** Copies the code block it sits in. */
export default function CopyButton() {
  const [copied, setCopied] = useState(false);
  const button = useRef<HTMLButtonElement>(null);

  async function copy() {
    const code = button.current?.closest("figure")?.querySelector("pre")?.textContent ?? "";
    try {
      await navigator.clipboard.writeText(code.trimEnd());
    } catch {
      return; // The browser refused; the code can still be selected by hand.
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <button
      ref={button}
      type="button"
      onClick={copy}
      className="rounded px-2 py-1 text-xs text-[var(--color-mist)] transition hover:bg-white/10 hover:text-white"
    >
      <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
    </button>
  );
}
