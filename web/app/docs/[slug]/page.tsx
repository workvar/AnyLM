import type { Metadata } from "next";
import { notFound } from "next/navigation";
import DocMarkdown from "@/components/docs/DocMarkdown";
import DocPager from "@/components/docs/DocPager";
import DocToc from "@/components/docs/DocToc";
import { REPO_URL } from "@/lib/config";
import { headingsOf, readDoc } from "@/lib/docs/content";
import { findDoc } from "@/lib/docs/nav";

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const doc = findDoc((await params).slug);
  if (!doc) return {};
  return {
    title: doc.title,
    description: doc.description,
    alternates: { canonical: `/docs/${doc.slug}` },
  };
}

export default async function DocsPage({ params }: Props) {
  const doc = findDoc((await params).slug);
  if (!doc) notFound();
  const markdown = await readDoc(doc.slug);

  return (
    <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_12rem] xl:gap-12">
      <article className="min-w-0 max-w-3xl">
        <h1 className="font-display text-4xl font-semibold tracking-tight">{doc.title}</h1>
        <p className="mt-3 text-lg text-[var(--color-mist)]">{doc.description}</p>
        <DocMarkdown>{markdown}</DocMarkdown>
        <p className="mt-12 text-sm text-[var(--color-mist)]">
          Something wrong or missing?{" "}
          <a
            href={`${REPO_URL}/edit/main/web/content/docs/${doc.slug}.md`}
            target="_blank"
            rel="noreferrer"
            className="text-[var(--color-slime)] hover:underline"
          >
            Edit this page on GitHub
          </a>
        </p>
        <DocPager slug={doc.slug} />
      </article>
      <aside className="hidden xl:block">
        <div className="sticky top-14 pt-12">
          <DocToc headings={headingsOf(markdown)} />
        </div>
      </aside>
    </div>
  );
}
