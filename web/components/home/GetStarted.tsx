import { REPO_URL } from "@/lib/config";
import { SHORTCUTS } from "./shortcuts.data";

const SETUP = `# 1. Models, through Ollama
ollama pull qwen2.5-coder:7b
ollama pull nomic-embed-text

# 2. Or build AnyLM from source
git clone ${REPO_URL}
cd AnyLM
./scripts/setup.sh
./scripts/dev.sh`;

export default function GetStarted() {
  return (
    <section className="mx-auto grid max-w-[75rem] gap-14 px-6 py-24 lg:grid-cols-2">
      <div className="min-w-0">
        <h2 className="font-display text-3xl font-semibold tracking-tight">Set up in a few minutes</h2>
        <p className="mt-4 text-[var(--color-mist)]">
          Install AnyLM and Ollama, pull a coding model and an embedding model, then open a folder.
          The source is on GitHub under the MIT license.
        </p>
        <pre className="mt-6 overflow-x-auto rounded-lg border border-white/10 bg-[var(--color-void-soft)] p-5 font-mono text-[13px] leading-relaxed text-white">
          <code>{SETUP}</code>
        </pre>
      </div>
      <div className="min-w-0">
        <h2 className="font-display text-3xl font-semibold tracking-tight">Shortcuts you already know</h2>
        <p className="mt-4 text-[var(--color-mist)]">Mod is Command on macOS and Ctrl on Windows and Linux.</p>
        <dl className="mt-6">
          {SHORTCUTS.map(([action, keys]) => (
            <div key={action} className="flex items-center justify-between border-b border-white/10 py-2.5 text-sm">
              <dt className="text-white">{action}</dt>
              <dd className="flex gap-1">
                {keys.split(" ").map((key) => (
                  <kbd key={key} className="rounded border border-white/15 bg-white/5 px-1.5 py-0.5 font-mono text-xs text-white">
                    {key}
                  </kbd>
                ))}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
