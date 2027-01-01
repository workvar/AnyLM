import { SNIPPET_TOKENS, TOKEN_CLASS } from "./code-sample.tokens";

export default function CodeSample() {
  return (
    <section id="api" className="mx-auto max-w-[75rem] scroll-mt-20 px-6 py-24">
      <div className="glass grid items-center gap-10 rounded-3xl p-8 lg:grid-cols-2 lg:p-12">
        <div>
          <p className="text-sm text-[var(--color-slime)]">Local API</p>
          <h2 className="font-display mt-3 text-3xl font-semibold tracking-tight">
            Works with anything already speaking OpenAI
          </h2>
          <p className="mt-4 text-[var(--color-mist)]">
            AnyLM serves your Ollama models at 127.0.0.1:3227/v1. Point Continue, a script or any
            OpenAI client at it, with the same requests and the same streaming. Create an
            API key under Settings, Organization, with an account.
          </p>
        </div>

        <pre className="overflow-x-auto rounded-2xl border border-white/10 bg-black/55 p-5 font-mono text-[13px] leading-relaxed">
          <code>
            {SNIPPET_TOKENS.map((t, i) => (
              <span key={i} className={TOKEN_CLASS[t.kind]}>
                {t.text}
              </span>
            ))}
          </code>
        </pre>
      </div>
    </section>
  );
}
