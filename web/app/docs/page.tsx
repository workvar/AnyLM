import type { Metadata } from "next";
import Link from "next/link";
import DocMarkdown from "@/components/docs/DocMarkdown";
import { PRODUCT_NAME } from "@/lib/config";
import { readDoc } from "@/lib/docs/content";
import { DOC_SECTIONS } from "@/lib/docs/nav";

export const metadata: Metadata = {
  title: "Docs",
  description: `How to use ${PRODUCT_NAME}, with worked examples you can copy.`,
  alternates: { canonical: "/docs" },
};

export default async function DocsHome() {
  return (
    <div className="max-w-3xl">
      <h1 className="font-display text-4xl font-semibold tracking-tight">{PRODUCT_NAME} docs</h1>
      <DocMarkdown>{await readDoc("index")}</DocMarkdown>
      {DOC_SECTIONS.map((section) => (
        <section key={section.title} className="mt-12">
          <h2 className="font-display text-xl font-semibold">{section.title}</h2>
          <ul className="mt-3 divide-y divide-white/10 border-y border-white/10">
            {section.pages.map((page) => (
              <li key={page.slug}>
                <Link
                  href={`/docs/${page.slug}`}
                  className="group grid gap-1 py-3 text-sm sm:grid-cols-[13rem_1fr] sm:gap-4"
                >
                  <span className="font-medium text-white group-hover:text-[var(--color-slime)]">
                    {page.title}
                  </span>
                  <span className="text-[var(--color-mist)]">{page.description}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
