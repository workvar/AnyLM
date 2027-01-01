import DocsLinks from "@/components/docs/DocsLinks";
import DocsMobileMenu from "@/components/docs/DocsMobileMenu";
import "./docs.css";

export default function DocsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-[75rem] px-6 pt-14 lg:grid lg:grid-cols-[13.5rem_minmax(0,1fr)] lg:gap-12">
      <DocsMobileMenu />
      <aside className="hidden lg:block">
        <nav
          aria-label="Documentation"
          className="sticky top-14 max-h-[calc(100dvh-3.5rem)] overflow-y-auto pb-10 pt-12"
        >
          <DocsLinks />
        </nav>
      </aside>
      <div className="min-w-0 pb-24 pt-10 lg:pt-12">{children}</div>
    </div>
  );
}
