import { FEATURE_INDEX, NOT_YET } from "./feature-index.data";

/** The whole feature list, laid out to be scanned. */
export default function FeatureIndex() {
  return (
    <section id="features" className="scroll-mt-20 border-y border-white/10 bg-[var(--color-void-soft)] px-6 py-24">
      <div className="mx-auto max-w-6xl">
        <h2 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">Every feature</h2>
        <div className="mt-12 grid gap-x-16 gap-y-14 lg:grid-cols-2">
          {FEATURE_INDEX.map((group) => (
            <div key={group.title}>
              <h3 className="border-b border-white/15 pb-3 text-lg font-semibold text-white">{group.title}</h3>
              <dl>
                {group.items.map(([name, detail]) => (
                  <div
                    key={name}
                    className="grid gap-1 border-b border-white/[0.07] py-3 text-sm sm:grid-cols-[11rem_1fr] sm:gap-4"
                  >
                    <dt className="font-medium text-white">{name}</dt>
                    <dd className="leading-relaxed text-[var(--color-mist)]">{detail}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </div>

        <div className="mt-14 border-t border-white/15 pt-8">
          <h3 className="text-lg font-semibold text-white">Not in the app yet</h3>
          <ul className="mt-4 space-y-2 text-sm text-[var(--color-mist)]">
            {NOT_YET.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
