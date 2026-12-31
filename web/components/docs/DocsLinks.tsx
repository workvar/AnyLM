"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { DOC_SECTIONS } from "@/lib/docs/nav";

/** The page list, with the open page marked. */
export default function DocsLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();

  return (
    <div className="space-y-7 text-sm">
      {DOC_SECTIONS.map((section) => (
        <div key={section.title}>
          <p className="font-semibold text-white">{section.title}</p>
          <ul className="mt-2 border-l border-white/10">
            {section.pages.map((page) => {
              const href = `/docs/${page.slug}`;
              const active = pathname === href;
              return (
                <li key={page.slug}>
                  <Link
                    href={href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={`-ml-px block border-l py-1.5 pl-4 transition ${
                      active
                        ? "border-[var(--color-slime)] text-[var(--color-slime)]"
                        : "border-transparent text-[var(--color-mist)] hover:border-white/40 hover:text-white"
                    }`}
                  >
                    {page.title}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}
