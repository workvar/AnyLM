import { readFile } from "node:fs/promises";
import path from "node:path";
import GithubSlugger from "github-slugger";

export interface DocHeading {
  id: string;
  text: string;
}

/** The Markdown of one page. Pass only slugs that are listed in nav.ts. */
export function readDoc(slug: string): Promise<string> {
  return readFile(path.join(process.cwd(), "content", "docs", `${slug}.md`), "utf8");
}

/** Second level headings, with the same ids that rehype-slug gives them. */
export function headingsOf(markdown: string): DocHeading[] {
  const slugger = new GithubSlugger();
  const headings: DocHeading[] = [];
  let inCode = false;
  for (const line of markdown.split("\n")) {
    if (line.startsWith("```")) inCode = !inCode;
    const match = inCode ? null : /^(#{1,6})\s+(.+)$/.exec(line);
    if (!match) continue;
    const text = match[2].replace(/[`*]/g, "");
    const id = slugger.slug(text);
    if (match[1].length === 2) headings.push({ id, text });
  }
  return headings;
}
