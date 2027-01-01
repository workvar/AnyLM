import Image from "next/image";
import { TOUR } from "./tour.data";

/** Full-width screenshots of the real app, one per job. */
export default function Tour() {
  return (
    <section id="tour" className="mx-auto max-w-[75rem] scroll-mt-20 px-6 py-24">
      <h2 className="font-display max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl">
        The work around the code, in the same window
      </h2>
      <div className="mt-14 space-y-24">
        {TOUR.map((stop) => (
          <article key={stop.id} className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.1fr)] lg:gap-12">
            <div className="lg:pt-4">
              <h3 className="text-xl font-semibold text-white">{stop.title}</h3>
              <p className="mt-3 leading-relaxed text-[var(--color-mist)]">{stop.body}</p>
              <ul className="mt-5 space-y-2 text-sm text-white">
                {stop.points.map((point) => (
                  <li key={point} className="flex gap-2.5">
                    <span aria-hidden className="mt-[0.45rem] h-1.5 w-1.5 shrink-0 rounded-[2px] bg-[var(--color-slime)]" />
                    {point}
                  </li>
                ))}
              </ul>
            </div>
            <Image
              src={stop.image}
              alt={stop.alt}
              width={2160}
              height={1310}
              sizes="(min-width: 1024px) 760px, 100vw"
              className="h-auto w-full rounded-lg border border-white/10"
            />
          </article>
        ))}
      </div>
    </section>
  );
}
