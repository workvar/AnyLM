// Tool execution. Every result is a string handed back to the model.
// Risky tools (shell, app launches, non-GET HTTP) go through `confirm`,
// an async callback that asks the user before running.
import { shell } from "electron";
import * as fs from "fs";
import * as path from "path";
import * as registry from "./registry";
import * as fsTools from "./fs-tools";
import { launch, runShell } from "./shell";
import * as contextRoot from "../context-root";
import { createProject } from "./create-project";
import * as grants from "../tool-grants";
import * as webSearch from "./web-search";
import {
  MAX_SEARCHES_PER_TURN,
  refuseBudget,
  refuseRepeat,
  searchKey,
} from "./search-budget";
import { NAMES as BROWSER_TOOLS } from "../dev/browser/tool-defs";
import { searchDocs } from "../dev/docs/search";
import { recordMove, recordWrite } from "../dev/edits/record";
import * as documents from "../documents";
import { generateDocumentToolMessage } from "../documents/messages";
import { normalizeFormat } from "../documents/normalize";

const MAX_OUTPUT = 20_000; // chars returned to the model

function clip(s) {
  const str = String(s == null ? "" : s);
  return str.length > MAX_OUTPUT ? str.slice(0, MAX_OUTPUT) + "\n…(truncated)" : str;
}

function shellEscape(v) {
  return `'${String(v).replace(/'/g, `'\\''`)}'`;
}

async function httpFetch(
  url: string,
  method = "GET",
  body?: unknown,
  signal?: AbortSignal
): Promise<string> {
  // Tools hand us either a ready-made string or a plain object; normalise so
  // an object body is not stringified as "[object Object]".
  const payload =
    body == null ? undefined : typeof body === "string" ? body : JSON.stringify(body);
  try {
    const res = await fetch(url, {
      method,
      signal,
      headers: payload ? { "Content-Type": "application/json" } : undefined,
      body: payload,
    });
    const text = await res.text();
    return clip(`HTTP ${res.status}\n${text}`);
  } catch (e) {
    return `Error: ${(e as Error).message}`;
  }
}

// Whether this specific call needs confirmation.
function isRisky(tool, args) {
  if (tool.name === "http_fetch")
    return String(args.method || "GET").toUpperCase() !== "GET";
  if (!tool.builtin && tool.kind === "http")
    return String(tool.method || "GET").toUpperCase() !== "GET";
  return !!tool.risky;
}

async function searchLibraryDocs(args, projectId?: string | null): Promise<string> {
  if (!projectId) return "Error: library docs are only available inside a project";
  const query = String(args.query || "").trim();
  if (!query) return "Error: query required";
  const found = await searchDocs(projectId, query, String(args.library || ""));
  if (!found.length) return "Nothing found. The library may not be stored for this project.";
  return found.map((p) => `[${p.source}]\n${p.text}`).join("\n\n");
}

async function execBuiltin(tool, args, context) {
  if (BROWSER_TOOLS.has(tool.name)) {
    // Loaded on first use: most turns never open the test browser.
    const browserTools = await import("../dev/browser/tools");
    return clip(await browserTools.execute(tool.name, args, context?.projectId, context?.model));
  }
  switch (tool.name) {
    case "ask_user": {
      if (!context || !context.ask) return "Error: cannot reach the user right now.";
      const question = String(args.question || "").trim();
      if (!question) return "Error: question required";
      const options = String(args.options || "")
        .split("|")
        .map((o) => o.trim())
        .filter(Boolean)
        .slice(0, 4);
      const answer = await context.ask({
        question,
        options,
        recommended: String(args.recommended || "").trim(),
      });
      if (answer == null) return "The user skipped the question. Use your best judgement.";
      return `The user answered: ${answer}`;
    }
    case "generate_document": {
      try {
        const projectId = context?.projectId || null;
        // The user named a format this turn. Small local models routinely send
        // a different one (asked for a deck, pass "pdf"), so the user's word
        // wins over the model's.
        const wanted = context?.wantedFormat || null;
        const call = wanted && normalizeFormat(args.format, args.title, args.content) !== wanted
          ? { ...args, format: wanted }
          : args;
        const file = await documents.generate(projectId, call);
        if (context?.onFile) context.onFile(file);
        return generateDocumentToolMessage(file.name, !!projectId);
      } catch (e) {
        return `Error: ${e.message}`;
      }
    }
    case "get_time":
      return new Date().toString();
    case "read_file": {
      const p = String(args.path || "");
      if (!p) return "Error: path required";
      try {
        const abs = fsTools.resolveRead(p);
        const stat = fs.statSync(abs);
        if (stat.size > 512 * 1024) return "Error: file larger than 512KB";
        return clip(fs.readFileSync(abs, "utf8"));
      } catch (e) {
        return `Error: ${e.message}`;
      }
    }
    case "list_directory":
      try {
        return clip(fsTools.listDirectory(args));
      } catch (e) {
        return `Error: ${e.message}`;
      }
    case "write_file":
      return recordWrite(
        contextRoot.resolveInside(args.path),
        String(args.content ?? ""),
        { model: context?.model, prompt: context?.prompt },
        () => fsTools.writeFile(args)
      );
    case "create_directory":
      return fsTools.createDirectory(args);
    case "move_path": {
      const result = fsTools.movePath(args);
      if (!result.startsWith("Error")) {
        recordMove(contextRoot.resolveInside(args.from), contextRoot.resolveInside(args.to));
      }
      return result;
    }
    case "copy_path":
      return fsTools.copyPath(args);
    case "delete_path":
      return await fsTools.deletePath(args);
    case "find_files":
      return clip(fsTools.findFiles(args));
    case "create_project":
      return createProject(args, {
        model: context?.model || null,
        onProjectCreated: context?.onProjectCreated,
      });
    case "web_search": {
      const query = String(args.query || "").trim();
      // Re-asking the same question in different words burns a tool round for
      // the same results, and enough of those hit the round cap — which is how
      // a turn ends with tools run and nothing written.
      const seen = context?.searchedQueries;
      const key = searchKey(query);
      if (key && seen) {
        if (seen.has(key)) return refuseRepeat(query);
        if (seen.size >= MAX_SEARCHES_PER_TURN) return refuseBudget();
        seen.add(key);
      }
      return clip(await webSearch.search(query));
    }
    case "open_app_or_url": {
      const target = String(args.target || "").trim();
      if (!target) return "Error: target required";
      if (/^https?:\/\//i.test(target)) {
        await shell.openExternal(target);
        return `Opened ${target} in the browser.`;
      }
      if (path.isAbsolute(target)) {
        const err = await shell.openPath(target);
        return err ? `Error: ${err}` : `Opened ${target}.`;
      }
      // Application by name (macOS `open -a`, Windows `start`, Linux best-effort).
      const cmd =
        process.platform === "darwin"
          ? `open -a ${shellEscape(target)}`
          : process.platform === "win32"
          ? `start "" ${shellEscape(target)}`
          : `${shellEscape(target.toLowerCase())} &`;
      return (await launch(cmd)) || `Launched ${target}.`;
    }
    case "run_shell":
      return runShell(String(args.command || ""), {
        cwd: contextRoot.get(),
        timeoutSeconds: args.timeout_seconds,
        signal: context?.signal,
      });
    case "search_library_docs":
      return clip(await searchLibraryDocs(args, context?.projectId));
    case "http_fetch": {
      const url = String(args.url || "");
      const method = String(args.method || "GET").toUpperCase();
      // Re-reading a URL costs a round trip and a tool round to return text
      // the model already has. Previously this refetched and prepended a note,
      // which models ignored; refuse outright instead. GET only — a repeated
      // POST is a different request and may legitimately need to run again.
      if (url && method === "GET" && context?.fetchedUrls?.has(url)) {
        return (
          `You already fetched ${url} this turn and its contents are above. ` +
          "Do not fetch it again. Fetch a DIFFERENT source, or write your answer from " +
          "what you already have."
        );
      }
      const body = await httpFetch(url, method, args.body, context?.signal);
      if (url && method === "GET") context?.fetchedUrls?.add(url);
      return body;
    }
    default:
      return `Error: unknown builtin "${tool.name}"`;
  }
}

async function execCustom(tool, args, context) {
  if (tool.kind === "http") {
    let url = tool.url;
    for (const p of tool.params || []) {
      url = url.replaceAll(`{${p.name}}`, encodeURIComponent(String(args[p.name] ?? "")));
    }
    return httpFetch(url, tool.method || "GET", undefined, context?.signal);
  }
  // Shell tool: substitute {param} placeholders with escaped values.
  let cmd = tool.command;
  for (const p of tool.params || []) {
    cmd = cmd.replaceAll(`{${p.name}}`, shellEscape(String(args[p.name] ?? "")));
  }
  return runShell(cmd, { cwd: contextRoot.get(), signal: context?.signal });
}

// Execute a tool call from the model.
// confirm(tool, args) → Promise<boolean>; only invoked for risky calls.
// allow: optional Set of names permitted even when globally disabled
// (tools referenced by an enabled skill).
// context: { projectId, model?, prompt?, onFile, onProjectCreated?, ask, fetchedUrls?,
// searchedQueries?, wantedFormat?, signal? }: chat context for tools that write
// project files, need an answer from the user, soft-dedupe http_fetch URLs
// within a turn, or must end when the user presses Stop.
async function execute(name, args, confirm, allow, context) {
  const tool = registry.get(name);
  const allowed = tool && (tool.enabled !== false || (allow && allow.has(name)));
  if (!allowed) return `Error: tool "${name}" is not available`;
  const parsedArgs = args && typeof args === "object" ? args : {};
  // A standing grant ("this session" / "always in this project") answers the
  // prompt in advance; without one, every risky call still asks.
  const granted = grants.isGranted(context?.projectId, name);
  if (isRisky(tool, parsedArgs) && !granted) {
    const ok = await confirm(tool, parsedArgs);
    if (!ok) return "The user declined to run this tool.";
  }
  try {
    return tool.builtin
      ? await execBuiltin(tool, parsedArgs, context)
      : await execCustom(tool, parsedArgs, context);
  } catch (e) {
    return `Error: ${e.message}`;
  }
}

export { execute, isRisky };

