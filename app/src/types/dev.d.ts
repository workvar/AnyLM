// Shapes shared by the project's Dev tools: main process, preload and renderer.
// Ambient on purpose (no imports or exports); see domain.d.ts.

/** Records the renderer may create, change and delete directly. */
interface DevItemData {
  request: ApiRequest;
  task: DevTask;
  eval: EvalCase;
  "eval-run": EvalRun;
  rule: ProjectRule;
}
type DevItemKind = keyof DevItemData;
type DevItem<T> = T & { id: string; createdAt: string; updatedAt: string };

interface DevFile {
  path: string;
  text: string;
  /** Per line, starting at line 1. */
  authors: Array<LineAuthor | null>;
  /** Times each line ran in the last coverage report; null when not measured. */
  coverage: Array<number | null> | null;
}

/** Not saved when the file changed on disk since it was opened. */
interface SaveResult {
  saved: boolean;
}

interface SearchOptions {
  query: string;
  matchCase: boolean;
  regex: boolean;
}
interface SearchMatch {
  line: number;
  before: string;
  match: string;
  after: string;
}
interface SearchResult {
  files: Array<{ path: string; matches: SearchMatch[] }>;
  matches: number;
  truncated: boolean;
}

/** Modified, new, or deleted. */
type GitLetter = "M" | "U" | "D";
interface GitStatus {
  branch: string | null;
  files: Record<string, GitLetter>;
}

/** The AI edit a line came from. */
interface LineAuthor {
  editId: string;
  model: string;
  prompt: string;
  at: string;
}

// Setup check
type CheckLevel = "ok" | "warn" | "fail";
interface SetupCheck {
  title: string;
  level: CheckLevel;
  detail: string;
  /** A command that fixes it, to copy or run. */
  fix?: string;
}

interface ProjectTemplate {
  id: string;
  name: string;
  description: string;
}

// Stack traces
interface TraceFrame {
  label: string;
  file: string;
  line: number;
  column: number | null;
  /** Path inside the project, when the file is one of its own. */
  path: string | null;
}
interface TraceResult {
  message: string;
  frames: TraceFrame[];
}

// Databases
interface DbConnection {
  id: string;
  name: string;
  type: "sqlite" | "postgres";
  /** File path, or the address without its password. */
  target: string;
}
interface DbTable {
  name: string;
  columns: Array<{ name: string; type: string }>;
}
interface DbResult {
  columns: string[];
  rows: Array<Array<string | null>>;
  /** Rows changed, for statements that return none. */
  changes: number | null;
  truncated: boolean;
  ms: number;
}

// API requests
interface ApiRequest {
  name: string;
  method: string;
  url: string;
  headers: string;
  body: string;
}
interface ApiResponse {
  status: number;
  statusText: string;
  ms: number;
  size: number;
  headers: Array<[string, string]>;
  body: string;
  truncated: boolean;
}

// Packages
interface PackageReport {
  ecosystem: "npm" | "pypi";
  name: string;
  installed: string;
  latest: string;
  direct: boolean;
  outdated: "major" | "minor" | "patch" | null;
  advisories: Array<{ title: string; severity: string; url: string; fixed: string }>;
}
interface PackageScan {
  checked: number;
  packages: PackageReport[];
  /** Parts of the scan that did not work, in plain words. */
  problems: string[];
}

// Coverage
interface CoverageReport {
  source: string | null;
  /** When the report was written. */
  at: string | null;
  files: Array<{ path: string; covered: number; total: number }>;
}

// Architecture
interface ArchitectureGraph {
  nodes: Array<{ id: string; files: string[] }>;
  edges: Array<{ from: string; to: string; count: number }>;
  external: number;
}

// AI edits and rules
type EditStatus = "open" | "kept" | "rejected" | "rewritten" | "replaced" | "gone";
interface AiEdit {
  id: string;
  path: string;
  model: string;
  prompt: string;
  createdAt: string;
  added: number;
  removed: number;
  status: EditStatus;
  /** A rule was already suggested from this edit. */
  learned: boolean;
}
interface DiffLine {
  type: "same" | "add" | "del" | "gap";
  text: string;
  before: number | null;
  after: number | null;
}
interface ProjectRule {
  text: string;
  status: "suggested" | "active" | "off";
  /** What the rule was learned from; empty when written by hand. */
  source: string;
}

// Library docs
interface LibraryDocs {
  key: string;
  ecosystem: "npm" | "pypi";
  name: string;
  installed: string;
  /** Version whose docs are stored, or null. */
  indexed: string | null;
  parts: number;
}

// Browser
interface BrowserLog {
  level: string;
  text: string;
}
interface BrowserState {
  open: boolean;
  url: string;
  title: string;
  logs: BrowserLog[];
  screenshot: string | null;
}

// Tasks
type TaskStatus = "todo" | "doing" | "review" | "done";
interface DevTask {
  title: string;
  notes: string;
  status: TaskStatus;
  /** Model the task is assigned to; empty for the user. */
  model: string;
  role: string;
  threadId: string | null;
}

// Model tests
interface EvalCase {
  name: string;
  prompt: string;
  /** Project files added to the prompt, one path per line. */
  files: string;
  /** Text the reply must contain, one per line. /slashes/ make a pattern. */
  mustInclude: string;
  mustNotInclude: string;
}
interface EvalResult {
  caseId: string;
  caseName: string;
  model: string;
  variant: string;
  passed: number;
  total: number;
  failed: string[];
  ms: number;
  tokensPerSecond: number | null;
  reply: string;
  error: string | null;
}
interface EvalRun {
  models: string[];
  variants: EvalVariant[];
  results: EvalResult[];
  stopped: boolean;
}
interface EvalVariant {
  name: string;
  instructions: string;
}

// Releases
type ReleaseBump = "major" | "minor" | "patch";
interface ReleasePlan {
  version: string | null;
  versionFile: string | null;
  next: Record<ReleaseBump, string>;
  lastTag: string | null;
  commits: number;
  notes: string;
  scripts: string[];
  problem: string | null;
}

interface DevProgress {
  projectId: string;
  scope: string;
  text: string;
  done?: number;
  total?: number;
}

/** Every Dev tools call: its arguments and its result. */
interface DevMethods {
  "items.list": { args: { kind: DevItemKind }; result: DevItem<any>[] };
  "items.save": { args: { kind: DevItemKind; id?: string; data: any }; result: DevItem<any> };
  "items.remove": { args: { kind: DevItemKind; id: string }; result: boolean };
  "files.list": { args: {}; result: string[] };
  "files.read": { args: { path: string }; result: DevFile };
  /** `opened` is the text the editor started from; null saves regardless. */
  "files.save": { args: { path: string; text: string; opened: string | null }; result: SaveResult };
  "files.create": { args: { path: string; folder: boolean }; result: string };
  "files.rename": { args: { path: string; to: string }; result: string };
  "files.trash": { args: { path: string }; result: boolean };
  "files.reveal": { args: { path: string }; result: boolean };
  "files.search": { args: SearchOptions; result: SearchResult };
  "git.status": { args: {}; result: GitStatus };
  "setup.check": { args: {}; result: SetupCheck[] };
  "templates.list": { args: {}; result: ProjectTemplate[] };
  "templates.apply": { args: { id: string }; result: string[] };
  "trace.parse": { args: { text: string }; result: TraceResult };
  "db.connections": { args: {}; result: DbConnection[] };
  "db.connect": { args: { name: string; type: "sqlite" | "postgres"; target: string }; result: DbConnection };
  "db.forget": { args: { id: string }; result: boolean };
  "db.tables": { args: { id: string }; result: DbTable[] };
  "db.query": { args: { id: string; sql: string; allowChanges: boolean }; result: DbResult };
  "api.send": { args: { request: ApiRequest }; result: ApiResponse };
  "packages.scan": { args: {}; result: PackageScan };
  "coverage.report": { args: {}; result: CoverageReport };
  "architecture.graph": { args: { depth: number }; result: ArchitectureGraph };
  "edits.list": { args: {}; result: AiEdit[] };
  "edits.diff": { args: { id: string }; result: DiffLine[] };
  "edits.keep": { args: { id: string }; result: boolean };
  "edits.reject": { args: { id: string }; result: boolean };
  "edits.learn": { args: { id: string; reason: string }; result: DevItem<ProjectRule> };
  "docs.list": { args: {}; result: LibraryDocs[] };
  "docs.index": { args: { keys: string[] }; result: LibraryDocs[] };
  "docs.remove": { args: { key: string }; result: LibraryDocs[] };
  "docs.search": { args: { query: string }; result: Array<{ source: string; text: string }> };
  "browser.open": { args: { url: string }; result: BrowserState };
  "browser.state": { args: {}; result: BrowserState };
  "browser.close": { args: {}; result: boolean };
  "evals.run": { args: { models: string[]; variants: EvalVariant[]; caseIds: string[] }; result: DevItem<EvalRun> };
  "evals.stop": { args: {}; result: boolean };
  "release.plan": { args: {}; result: ReleasePlan };
  "release.apply": { args: { version: string; notes: string }; result: string[] };
  "release.tag": { args: { version: string }; result: string };
  "release.build": { args: { script: string }; result: string };
}
type DevMethod = keyof DevMethods;
