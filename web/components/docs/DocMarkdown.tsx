import Link from "next/link";
import ReactMarkdown, { type Components } from "react-markdown";
import rehypeHighlight from "rehype-highlight";
import rehypeSlug from "rehype-slug";
import remarkGfm from "remark-gfm";
import Keys from "@/components/site/Keys";
import CodeBlock from "./CodeBlock";

const COMPONENTS: Components = {
  pre: ({ children }) => <CodeBlock>{children}</CodeBlock>,
  // Shortcuts are written as `Mod Shift P` in the Markdown.
  code: ({ className, children }) =>
    typeof children === "string" && /^Mod( |$)/.test(children) ? (
      <Keys keys={children} />
    ) : (
      <code className={className}>{children}</code>
    ),
  a: ({ href = "", children }) =>
    /^https?:/.test(href) ? (
      <a href={href} target="_blank" rel="noreferrer">
        {children}
      </a>
    ) : (
      <Link href={href}>{children}</Link>
    ),
  table: ({ children }) => (
    <div className="doc-table" tabIndex={0}>
      <table>{children}</table>
    </div>
  ),
  img: ({ src, alt }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={typeof src === "string" ? src : undefined} alt={alt ?? ""} loading="lazy" />
  ),
};

export default function DocMarkdown({ children }: { children: string }) {
  return (
    <div className="doc-body">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeSlug, [rehypeHighlight, { plainText: ["text", "prompt"] }]]}
        components={COMPONENTS}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
