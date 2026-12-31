import type { ComponentProps, ReactElement } from "react";
import CopyButton from "./CopyButton";

const LABELS: Record<string, string> = {
  bash: "Terminal",
  js: "JavaScript",
  json: "JSON",
  md: "Markdown",
  prompt: "Ask in chat",
  python: "Python",
  sql: "SQL",
  text: "Text",
  ts: "TypeScript",
};

function languageOf(children: ComponentProps<"pre">["children"]): string {
  const className = (children as ReactElement<{ className?: string }>)?.props?.className ?? "";
  return /language-(\w+)/.exec(className)?.[1] ?? "text";
}

export default function CodeBlock({ children }: ComponentProps<"pre">) {
  const language = languageOf(children);
  return (
    <figure className="doc-code" data-language={language}>
      <figcaption>
        <span>{LABELS[language] ?? language}</span>
        <CopyButton />
      </figcaption>
      <pre tabIndex={0}>{children}</pre>
    </figure>
  );
}
