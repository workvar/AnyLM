import Link from "next/link";
import { neighbours, type DocPage } from "@/lib/docs/nav";

function PagerLink({ page, label, end }: { page?: DocPage; label: string; end?: boolean }) {
  if (!page) return <span className="hidden sm:block" />;
  return (
    <Link
      href={`/docs/${page.slug}`}
      className={`rounded-lg border border-white/10 px-4 py-3 transition hover:border-[var(--color-slime)]/50 ${end ? "sm:text-right" : ""}`}
    >
      <span className="block text-xs text-[var(--color-mist)]">{label}</span>
      <span className="mt-1 block text-sm font-medium text-white">{page.title}</span>
    </Link>
  );
}

export default function DocPager({ slug }: { slug: string }) {
  const { previous, next } = neighbours(slug);
  return (
    <nav aria-label="Previous and next page" className="mt-16 grid gap-3 border-t border-white/10 pt-8 sm:grid-cols-2">
      <PagerLink page={previous} label="Previous" />
      <PagerLink page={next} label="Next" end />
    </nav>
  );
}
