// Picks syntax support for a file from its name. Part of the editor bundle.
import { cpp } from "@codemirror/lang-cpp";
import { css } from "@codemirror/lang-css";
import { go } from "@codemirror/lang-go";
import { html } from "@codemirror/lang-html";
import { java } from "@codemirror/lang-java";
import { javascript } from "@codemirror/lang-javascript";
import { json } from "@codemirror/lang-json";
import { markdown } from "@codemirror/lang-markdown";
import { php } from "@codemirror/lang-php";
import { python } from "@codemirror/lang-python";
import { rust } from "@codemirror/lang-rust";
import { sass } from "@codemirror/lang-sass";
import { sql } from "@codemirror/lang-sql";
import { vue } from "@codemirror/lang-vue";
import { xml } from "@codemirror/lang-xml";
import { yaml } from "@codemirror/lang-yaml";
import { StreamLanguage, type StreamParser } from "@codemirror/language";
import type { Extension } from "@codemirror/state";
import { csharp, dart, kotlin, scala } from "@codemirror/legacy-modes/mode/clike";
import { diff } from "@codemirror/legacy-modes/mode/diff";
import { dockerFile } from "@codemirror/legacy-modes/mode/dockerfile";
import { lua } from "@codemirror/legacy-modes/mode/lua";
import { powerShell } from "@codemirror/legacy-modes/mode/powershell";
import { properties } from "@codemirror/legacy-modes/mode/properties";
import { r } from "@codemirror/legacy-modes/mode/r";
import { ruby } from "@codemirror/legacy-modes/mode/ruby";
import { shell } from "@codemirror/legacy-modes/mode/shell";
import { swift } from "@codemirror/legacy-modes/mode/swift";
import { toml } from "@codemirror/legacy-modes/mode/toml";

type Language = [name: string, load: () => Extension];

const old = (parser: StreamParser<any>) => () => StreamLanguage.define(parser);

/** File endings, separated by spaces, for each language. */
const BY_ENDING: Array<[string, Language]> = [
  ["ts mts cts", ["TypeScript", () => javascript({ typescript: true })]],
  ["tsx", ["TypeScript JSX", () => javascript({ typescript: true, jsx: true })]],
  ["js mjs cjs jsx", ["JavaScript", () => javascript({ jsx: true })]],
  ["py pyi", ["Python", python]],
  ["json jsonc map webmanifest", ["JSON", json]],
  ["html htm svelte astro", ["HTML", html]],
  ["vue", ["Vue", vue]],
  ["css less", ["CSS", css]],
  ["scss", ["SCSS", sass]],
  ["sass", ["Sass", () => sass({ indented: true })]],
  ["md mdx markdown", ["Markdown", markdown]],
  ["sql", ["SQL", sql]],
  ["java", ["Java", java]],
  ["c h", ["C", cpp]],
  ["cc cpp cxx hpp hh ino", ["C++", cpp]],
  ["rs", ["Rust", rust]],
  ["go", ["Go", go]],
  ["php", ["PHP", php]],
  ["xml svg plist xaml csproj", ["XML", xml]],
  ["yml yaml", ["YAML", yaml]],
  ["cs", ["C#", old(csharp)]],
  ["kt kts gradle", ["Kotlin", old(kotlin)]],
  ["scala", ["Scala", old(scala)]],
  ["dart", ["Dart", old(dart)]],
  ["swift", ["Swift", old(swift)]],
  ["rb rake gemspec", ["Ruby", old(ruby)]],
  ["sh bash zsh", ["Shell", old(shell)]],
  ["ps1", ["PowerShell", old(powerShell)]],
  ["lua", ["Lua", old(lua)]],
  ["r", ["R", old(r)]],
  ["toml", ["TOML", old(toml)]],
  ["ini properties cfg conf env", ["Properties", old(properties)]],
  ["diff patch", ["Diff", old(diff)]],
];
const LANGUAGES = new Map(BY_ENDING.flatMap(([ends, language]) => ends.split(" ").map((e) => [e, language] as const)));

const BY_NAME: Array<[RegExp, string]> = [
  [/^\.env/, "env"],
  [/^(gemfile|rakefile|podfile)$/, "rb"],
  [/^\.(git|docker|npm|prettier|eslint)ignore$|^\.editorconfig$|^\.npmrc$/, "ini"],
  [/^\.(bash|zsh)rc$|^\.profile$/, "sh"],
];

export function languageFor(path: string): { name: string; extension: Extension } {
  const file = path.split("/").pop()!.toLowerCase();
  if (/^dockerfile/.test(file)) return { name: "Dockerfile", extension: old(dockerFile)() };
  const ending = BY_NAME.find(([pattern]) => pattern.test(file))?.[1] || file.split(".").pop()!;
  const found = LANGUAGES.get(ending);
  return found ? { name: found[0], extension: found[1]() } : { name: "Plain text", extension: [] };
}
