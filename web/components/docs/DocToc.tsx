import type { DocHeading } from "@/lib/docs/content";

export default function DocToc({ headings }: { headings: DocHeading[] }) {
  if (headings.length < 2) return null;
  return (
    <nav aria-label="On this page" className="text-sm">
      <p className="font-semibold text-white">On this page</p>
      <ul className="mt-3 space-y-2">
        {headings.map((heading) => (
          <li key={heading.id}>
            <a href={`#${heading.id}`} className="text-[var(--color-mist)] transition hover:text-white">
              {heading.text}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
