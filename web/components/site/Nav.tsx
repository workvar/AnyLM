import Link from "next/link";
import { PRODUCT_NAME, REPO_URL } from "@/lib/config";
import NavDownloadCta from "./NavDownloadCta";

const LINKS = [
  { href: "/#tour", label: "Tour" },
  { href: "/#features", label: "Features" },
  { href: "/#api", label: "API" },
  { href: "/#compare", label: "Compare" },
  { href: "/docs", label: "Docs" },
  { href: "/releases", label: "Releases" },
];

export default function Nav() {
  return (
    <header className="fixed inset-x-0 top-0 z-40 border-b border-white/10 bg-[var(--md-sys-color-background)]/90 px-6 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3">
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2 font-semibold tracking-tight"
        >
          <span className="grid h-7 w-7 place-items-center rounded-full bg-[var(--md-sys-color-primary)] text-sm text-[var(--md-sys-color-on-primary)]">
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden>
              <circle cx="12" cy="12" r="3" fill="currentColor" />
              <path
                d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
          </span>
          <span className="pr-1">{PRODUCT_NAME}</span>
        </Link>

        <nav className="hidden items-center gap-1 text-sm md:flex">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="rounded-md px-3 py-1.5 text-[var(--md-sys-color-on-surface-variant)] transition hover:bg-[color-mix(in_srgb,var(--md-sys-color-on-surface)_8%,transparent)] hover:text-[var(--md-sys-color-on-surface)]"
            >
              {l.label}
            </Link>
          ))}
          <a
            href={REPO_URL}
            target="_blank"
            rel="noreferrer"
            className="rounded-md px-3 py-1.5 text-[var(--md-sys-color-on-surface-variant)] transition hover:bg-[color-mix(in_srgb,var(--md-sys-color-on-surface)_8%,transparent)] hover:text-[var(--md-sys-color-on-surface)]"
          >
            GitHub
          </a>
        </nav>

        <div className="flex items-center gap-4">
          <Link href="/docs" className="text-sm text-[var(--md-sys-color-on-surface-variant)] md:hidden">
            Docs
          </Link>
          <NavDownloadCta />
        </div>
      </div>
    </header>
  );
}
