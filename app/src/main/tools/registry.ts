// Tool registry: built-in tools plus user-defined custom tools.
// Custom tools persist in userData/anylm-tools.json. Definitions convert to
// Ollama function-calling schemas via ollamaTools().
import { app } from "electron";
import * as fs from "fs";
import * as path from "path";
import { TOOL_DEFS as BROWSER_TOOLS } from "../dev/browser/tool-defs";

// Built-ins. `risky: true` tools require user confirmation before running —
// unless the user granted a standing permission for them (see ../tool-grants).
const BUILTINS = [
  {
    id: "get_time",
    name: "get_time",
    builtin: true,
    risky: false,
    description: "Get the current date and time on this computer.",
    params: [],
  },
  {
    id: "read_file",
    name: "read_file",
    builtin: true,
    risky: false,
    description: "Read a text file and return its contents. Paths may be relative to the working folder.",
    params: [{ name: "path", description: "File path (relative to working folder, or absolute)", required: true }],
  },
  {
    id: "list_directory",
    name: "list_directory",
    builtin: true,
    risky: false,
    description:
      "List files and folders in a directory, with sizes and modified dates. Paths may be relative to the working folder.",
    params: [{ name: "path", description: "Directory path (relative to working folder, or absolute)", required: true }],
  },
  {
    id: "write_file",
    name: "write_file",
    builtin: true,
    risky: true,
    description:
      "Create or overwrite a text file inside the context folder (code, notes, configs). Parent folders are created automatically. Read an existing file before overwriting it.",
    params: [
      { name: "path", description: "File path relative to the working folder", required: true },
      { name: "content", description: "Full text content of the file", required: true },
    ],
  },
  {
    id: "create_directory",
    name: "create_directory",
    builtin: true,
    risky: true,
    description: "Create a folder (and any missing parents) inside the context folder.",
    params: [{ name: "path", description: "Folder path relative to the working folder", required: true }],
  },
  {
    id: "move_path",
    name: "move_path",
    builtin: true,
    risky: true,
    description: "Move or rename a file or folder inside the working folder. Use this to organize files.",
    params: [
      { name: "from", description: "Current path, relative to the working folder", required: true },
      { name: "to", description: "New path, relative to the working folder", required: true },
    ],
  },
  {
    id: "copy_path",
    name: "copy_path",
    builtin: true,
    risky: true,
    description: "Copy a file or folder inside the working folder.",
    params: [
      { name: "from", description: "Source path, relative to the working folder", required: true },
      { name: "to", description: "Destination path, relative to the working folder", required: true },
    ],
  },
  {
    id: "delete_path",
    name: "delete_path",
    builtin: true,
    risky: true,
    description: "Move a file or folder in the working folder to the system trash (recoverable).",
    params: [{ name: "path", description: "Path relative to the working folder", required: true }],
  },
  {
    id: "find_files",
    name: "find_files",
    builtin: true,
    risky: false,
    description:
      "Search the working folder recursively for files/folders whose name matches a substring or *glob* pattern.",
    params: [
      { name: "query", description: "Name substring or glob, e.g. *.png or report", required: true },
      { name: "path", description: "Subfolder to search (default: whole working folder)", required: false },
    ],
  },
  {
    id: "create_project",
    name: "create_project",
    builtin: true,
    risky: true,
    description:
      "Create a new AnyLM project with its own folder on disk, and make that folder the place " +
      "file tools write to for the rest of this turn. Use when the user asks to start a new " +
      "project, app, or body of work that deserves its own folder.",
    params: [
      { name: "name", description: "Project name (also the folder name)", required: true },
      {
        name: "instructions",
        description: "Standing instructions for the project (optional)",
        required: false,
      },
    ],
  },
  {
    id: "web_search",
    name: "web_search",
    builtin: true,
    risky: false,
    description:
      "Search the web (DuckDuckGo) and return top results with URLs and snippets. Use when you lack current or specific information.",
    params: [{ name: "query", description: "Search query", required: true }],
  },
  {
    id: "open_app_or_url",
    name: "open_app_or_url",
    builtin: true,
    risky: true,
    description:
      "Open an application, file, or URL on this computer (e.g. open a website in the browser, open Calculator, open a document).",
    params: [
      {
        name: "target",
        description: "A URL (https://…), an absolute file path, or an application name",
        required: true,
      },
    ],
  },
  {
    id: "run_shell",
    name: "run_shell",
    builtin: true,
    risky: true,
    description:
      "Run a shell command in the project or working folder and return its output. Use for builds, " +
      "tests, git, and automation the other tools can't do. Stops after 120 seconds by default.",
    params: [
      { name: "command", description: "The shell command to execute", required: true },
      {
        name: "timeout_seconds",
        description: "Time limit in seconds for slow commands such as installs (up to 600)",
        required: false,
      },
    ],
  },
  {
    id: "http_fetch",
    name: "http_fetch",
    builtin: true,
    risky: false, // non-GET methods are escalated to risky at execution time
    description: "Call an HTTP API and return the response body (for local or web services).",
    params: [
      { name: "url", description: "Full URL to request", required: true },
      { name: "method", description: "HTTP method (default GET)", required: false },
      { name: "body", description: "Request body for POST/PUT (JSON string)", required: false },
    ],
  },
  {
    id: "ask_user",
    name: "ask_user",
    builtin: true,
    risky: false,
    description:
      "Ask the user one clarifying question and wait for their answer. Use when a choice " +
      "would change the result and you cannot infer it.",
    params: [
      { name: "question", description: "The question, one sentence", required: true },
      {
        name: "options",
        description: "2-4 short answers separated by | (optional)",
        required: false,
      },
      {
        name: "recommended",
        description: "Which option you recommend (optional)",
        required: false,
      },
    ],
  },
  {
    id: "generate_document",
    name: "generate_document",
    builtin: true,
    risky: true, // always asks the user before creating a file
    description:
      "Create a real document file (pdf, docx, pptx, xlsx, or md) on disk, in the current " +
      "project's folder or the user's Documents/AnyLM/generated folder. This tool is how you " +
      "produce files — you are never unable to make a PDF or a Word document. " +
      "ONLY call this when the user's latest message explicitly asks for a document, PDF, Word file, " +
      "presentation, or similar file. NEVER call it unprompted or as a side effect of answering. " +
      "When the user asked you to research or use current online info, call web_search and http_fetch " +
      "before this tool. Content is markdown with substantive sections (paragraphs under headings — " +
      "not an empty outline); for pptx each '#' or '##' heading starts a new slide.",
    params: [
      { name: "format", description: "File format: pdf, docx, pptx, xlsx, or md", required: true },
      { name: "title", description: "Document title, also used as the filename", required: true },
      { name: "content", description: "Full document content in markdown", required: true },
    ],
  },
  {
    id: "search_library_docs",
    name: "search_library_docs",
    builtin: true,
    risky: false,
    projectOnly: true,
    description:
      "Search the stored documentation of the library versions this project has installed. Use it " +
      "before calling a library API you are not certain about.",
    params: [
      { name: "query", description: "What you want to know", required: true },
      { name: "library", description: "Package name, to search only that one", required: false },
    ],
  },
  ...BROWSER_TOOLS,
];

function filePath() {
  return path.join(app.getPath("userData"), "anylm-tools.json");
}

function readStore() {
  try {
    return JSON.parse(fs.readFileSync(filePath(), "utf8"));
  } catch {
    return { disabled: [], custom: [] };
  }
}

function writeStore(store) {
  fs.writeFileSync(filePath(), JSON.stringify(store, null, 2));
}

function newId() {
  return "t_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

// All tools with their enabled state (for the Tools manager UI).
function list() {
  const store = readStore();
  const builtins = BUILTINS.map((t) => ({ ...t, enabled: !store.disabled.includes(t.id) }));
  const custom = (store.custom || []).map((t) => ({ ...t, builtin: false }));
  return [...builtins, ...custom];
}

function enabledTools() {
  return list().filter((t) => t.enabled !== false);
}

function get(name) {
  return list().find((t) => t.name === name) || null;
}

function toggle(id, enabled) {
  const store = readStore();
  if (BUILTINS.some((t) => t.id === id)) {
    store.disabled = (store.disabled || []).filter((d) => d !== id);
    if (!enabled) store.disabled.push(id);
  } else {
    const t = (store.custom || []).find((c) => c.id === id);
    if (t) t.enabled = enabled;
  }
  writeStore(store);
  return true;
}

// Create or update a custom tool.
// tool: { id?, name, description, kind: "shell"|"http", command?, url?, method?, params: [{name, description, required}] }
function save(tool) {
  const store = readStore();
  store.custom = store.custom || [];
  const clean = {
    id: tool.id || newId(),
    name: sanitizeName(tool.name),
    description: String(tool.description || ""),
    kind: tool.kind === "http" ? "http" : "shell",
    command: String(tool.command || ""),
    url: String(tool.url || ""),
    method: String(tool.method || "GET").toUpperCase(),
    params: Array.isArray(tool.params)
      ? tool.params
          .filter((p) => p && p.name)
          .map((p) => ({
            name: sanitizeName(p.name),
            description: String(p.description || ""),
            required: !!p.required,
          }))
      : [],
    enabled: tool.enabled !== false,
    // Shell tools are always risky; HTTP tools only when non-GET.
    risky: tool.kind !== "http" || String(tool.method || "GET").toUpperCase() !== "GET",
  };
  const i = store.custom.findIndex((c) => c.id === clean.id);
  if (i === -1) store.custom.push(clean);
  else store.custom[i] = clean;
  writeStore(store);
  return clean;
}

function remove(id) {
  const store = readStore();
  store.custom = (store.custom || []).filter((c) => c.id !== id);
  writeStore(store);
  return true;
}

function sanitizeName(name) {
  return String(name || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 48);
}

/** Tools that need an open project, such as the test browser. */
function isProjectOnly(name: string): boolean {
  return BUILTINS.some((t) => t.name === name && "projectOnly" in t);
}

// Ollama /api/chat `tools` payload for all enabled tools.
function ollamaTools() {
  return enabledTools().map((t) => ({
    type: "function" as const,
    function: {
      name: t.name,
      description: t.description,
      parameters: {
        type: "object" as const,
        properties: Object.fromEntries(
          (t.params || []).map((p) => [p.name, { type: "string", description: p.description }])
        ),
        required: (t.params || []).filter((p) => p.required).map((p) => p.name),
      },
    },
  }));
}

export { list, enabledTools, get, toggle, save, remove, ollamaTools, isProjectOnly };

