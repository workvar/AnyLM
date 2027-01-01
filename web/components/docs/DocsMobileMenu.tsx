"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { DOC_PAGES } from "@/lib/docs/nav";
import DocsLinks from "./DocsLinks";

/** The page list for small screens, folded away until it is needed. */
export default function DocsMobileMenu() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const current = DOC_PAGES.find((page) => pathname === `/docs/${page.slug}`);

  return (
    <div className="sticky top-14 z-30 -mx-6 border-b border-white/10 bg-[var(--color-void)] px-6 lg:hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="docs-menu"
        onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between py-3 text-sm text-white"
      >
        <span>{current?.title ?? "All pages"}</span>
        <span className="text-[var(--color-mist)]">{open ? "Close" : "Menu"}</span>
      </button>
      <nav
        id="docs-menu"
        aria-label="Documentation"
        hidden={!open}
        className="max-h-[70dvh] overflow-y-auto pb-6 pt-2"
      >
        <DocsLinks onNavigate={() => setOpen(false)} />
      </nav>
    </div>
  );
}
