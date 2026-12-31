export interface FeatureGroup {
  title: string;
  items: Array<[name: string, detail: string]>;
}

/** Every feature in the app. Keep in step with the README. */
export const FEATURE_INDEX: FeatureGroup[] = [
  {
    title: "Editor",
    items: [
      ["Code editor", "Highlighting for over 30 file types, folding, multiple cursors, bracket matching"],
      ["Tabs", "Files and tools side by side, with unsaved changes marked"],
      ["Explorer", "Create, rename, move and trash files, with git marks"],
      ["Go to file and commands", "One box for files and every command"],
      ["Find in files", "Text or regular expression, across the project"],
      ["Safe saving", "Asks first when a file changed on disk since you opened it"],
      ["Light and dark", "Follows your system, or stays on the one you pick"],
    ],
  },
  {
    title: "AI in your code",
    items: [
      ["Docked chat", "Reads, writes and moves files in the project, and runs commands"],
      ["Approval", "Risky actions wait for you: once, for this session, or for the project"],
      ["Line authorship", "Which model wrote a line, when, and what you asked"],
      ["AI edits", "A diff for every AI change, with keep and undo"],
      ["Rules", "Learned from edits you reject, used only once you approve them"],
      ["Tasks", "Assign work to a model with a role, then review it"],
      ["Agents", "Complex requests are split between agents and merged"],
      ["Model tests", "Score models and instructions on questions about your code"],
    ],
  },
  {
    title: "Understand and debug",
    items: [
      ["Architecture", "Diagram from your imports, copied as Mermaid"],
      ["Test coverage", "Reads lcov, Istanbul and Cobertura reports, shown beside lines"],
      ["Stack traces", "Paste an error from seven languages, land on the failing line"],
      ["Library docs", "Docs for the exact versions you installed, searchable offline"],
      ["Setup check", "Missing tools, wrong versions, packages and .env keys"],
    ],
  },
  {
    title: "Run and ship",
    items: [
      ["Test browser", "AIs open your localhost app, click, read errors, take screenshots"],
      ["API requests", "Send and save requests, with values from .env"],
      ["Database", "Tables and queries for SQLite and PostgreSQL, read-only by default"],
      ["Packages", "Outdated and vulnerable npm and Python packages"],
      ["Templates", "Start from a website, React app, Node API or Python API"],
      ["Release helper", "Version, changelog, commit, tag and build"],
    ],
  },
  {
    title: "Context and memory",
    items: [
      ["Project context", "Shared instructions, files and links for every chat in a project"],
      ["File types", "Code, PDF, Word, Excel, CSV, PowerPoint, images and folders"],
      ["Local search index", "Chroma, running on your machine"],
      ["Context meter", "See how full the model's memory is, and compact a long chat"],
      ["Artifacts", "Generate and preview PDF, Word, Excel, PowerPoint and Markdown"],
      ["Skills", "Web research, Google Calendar, Outlook and your own"],
    ],
  },
  {
    title: "Models and platform",
    items: [
      ["Ollama models", "Install, remove and compare models inside the app"],
      ["OpenAI-compatible API", "127.0.0.1:3227/v1 for other apps, with a key from your account"],
      ["Memory protection", "Stops a run before your computer runs out of memory"],
      ["Local storage", "SQLite database, with your old data kept as a backup"],
      ["Optional sign-in", "Needed only for organizations, API keys, Google and Outlook"],
      ["Auto-update", "From GitHub Releases, on macOS, Windows and Linux"],
    ],
  },
];

export const NOT_YET = [
  "A built-in terminal. AIs can run commands, but you use your own terminal.",
  "Autocomplete from a language server, and a step-by-step debugger.",
  "Cloud models. Everything runs through Ollama for now.",
];
