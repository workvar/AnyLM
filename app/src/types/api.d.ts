// The contract preload.ts exposes on `window.api`. This is the single source
// of truth for the IPC surface: preload implements it, the renderer consumes
// it, so a rename on one side is a compile error on the other.
//
// Ambient on purpose (no imports/exports) — see domain.d.ts.

/** Every on*() subscriber returns its own unsubscribe function. */
type Unsubscribe = () => void;
type OllamaSetupState = "running" | "installed" | "missing";
type AnalyticsCategory = "productUsage" | "reliability" | "chatEvents";

interface AnalyticsCaptureDraft {
  event: string;
  category: AnalyticsCategory;
  properties?: Record<string, unknown>;
}

type StartupDepKind = "bundled" | "external";

interface StartupDepStatus {
  id: "chroma" | "graph" | "ollama";
  kind: StartupDepKind;
  ok: boolean;
  message: string;
}

interface StartupDepsReport {
  ready: boolean;
  deps: StartupDepStatus[];
}

type ActivityIpcEvent = ActivityEvent & { id: string };

interface ToolConfirmRequest {
  id: string;
  token: string;
  tool: { name: string; description: string };
  args: Record<string, unknown>;
}

interface ResumedConfirmResult {
  ok: boolean;
  output: string;
  files: GeneratedFile[];
}

interface GovernanceEvent {
  id: string;
  warnings: string[];
}

interface AskEvent {
  id: string;
  token: string;
  question: string;
  options?: string[];
  recommended?: string;
}

/** What context the model was given for a turn — feeds the rail Context panel. */
interface ChatContextEvent {
  id: string;
  sources: string[];
  attachments: string[];
  memory: boolean;
  graph: boolean;
  general: number;
  customized: boolean;
  document: string;
}

/** A file picked or dropped by the user. */
interface FileUpload {
  name: string;
  bytes: ArrayBuffer;
}

interface ContextProgress {
  phase: "reading" | "indexing" | "summarizing";
  done?: number;
  total?: number;
}

interface ContextAddResult {
  project: PublicProject | null;
  /** Why the file could not be added, in words for the user. */
  error: string | null;
}

interface FileTextResult {
  text: string;
  error: string | null;
}

interface GraphSummary {
  entities: number;
  relations: number;
  top: string[];
}

interface UpdateStatus {
  state: string;
  version?: string;
  percent?: number;
  notes?: string;
  error?: string;
}

interface ChatPayload {
  projectId?: string | null;
  threadId?: string | null;
  model: string;
  messages: StoredMessage[];
  useTools?: boolean;
  skillOverrides?: string[];
}

interface AnyLmApi {
  platform: NodeJS.Platform;
  isPackaged: boolean;

  // Auth
  authMe(): Promise<AuthUser | null>;
  authLogin(email: string, password: string): Promise<AuthUser>;
  authRegister(email: string, password: string, name: string): Promise<AuthUser>;
  authOAuth(provider: string): Promise<AuthUser>;
  authLogout(): Promise<{ success: boolean }>;

  // Governance
  gov<T = any>(method: string, path: string, body?: unknown): Promise<T>;
  govEffective(): Promise<Policy[]>;
  govIdentity(): Promise<Identity>;
  exportUsage(orgId: string): Promise<string | null>;

  // Working folder
  workspaceGet(): Promise<string>;
  workspacePick(): Promise<string>;
  workspaceClear(): Promise<boolean>;
  onWorkspaceChanged(cb: (p: { root: string }) => void): Unsubscribe;

  // Tools
  toolsList(): Promise<ToolDefinition[]>;
  toolsSave(tool: Partial<ToolDefinition>): Promise<ToolDefinition>;
  toolsDelete(id: string): Promise<boolean>;
  toolsToggle(id: string, enabled: boolean): Promise<ToolDefinition | null>;

  // Skills
  skillsList(): Promise<SkillDefinition[]>;
  skillsSave(skill: Partial<SkillDefinition>): Promise<SkillDefinition>;
  skillsDelete(id: string): Promise<boolean>;
  skillsToggle(id: string, enabled: boolean): Promise<SkillDefinition | null>;
  skillsConnectors(): Promise<ConnectorStatus[]>;
  skillsConnect(provider: string): Promise<ConnectorStatus[]>;
  skillsDisconnect(provider: string): Promise<ConnectorStatus[]>;

  // Chat-time events
  onActivity(cb: (e: ActivityIpcEvent) => void): Unsubscribe;
  onChatContext(cb: (e: ChatContextEvent) => void): Unsubscribe;
  onToolConfirm(cb: (r: ToolConfirmRequest) => void): Unsubscribe;
  replyToolConfirm(
    token: string,
    approved: boolean,
    scope?: "once" | "session" | "project"
  ): void;
  confirmsSave(record: PendingConfirmRecord): Promise<PendingConfirmRecord | null>;
  confirmsRemove(token: string): Promise<boolean>;
  confirmsForKey(key: string): Promise<PendingConfirmRecord[]>;
  confirmsResume(token: string): Promise<ResumedConfirmResult>;
  onFileGenerated(cb: (f: GeneratedFile & { id: string }) => void): Unsubscribe;
  onGovernance(cb: (e: GovernanceEvent) => void): Unsubscribe;
  onAsk(cb: (e: AskEvent) => void): Unsubscribe;
  replyAsk(token: string, answer: string | null): void;
  cancelChat(id: string): void;

  // Settings
  getSettings(): Promise<AppSettings>;
  setSettings(patch: Partial<AppSettings>): Promise<AppSettings>;
  getVersion(): Promise<string>;

  // Analytics
  analyticsAvailable(): Promise<boolean>;
  analyticsClarityConfig(): Promise<{ id: string | null; enabled: boolean }>;
  analyticsCapture(draft: AnalyticsCaptureDraft): Promise<void>;

  // Local OpenAI-compatible endpoint
  proxyStatus(): Promise<ProxyStatus>;

  // General knowledge base
  knowledgeCount(): Promise<number>;
  knowledgeClear(): Promise<boolean>;

  // Customize (personal context applied to every chat)
  userContextGet(): Promise<UserContext>;
  userContextSet(patch: Partial<UserContext>): Promise<UserContext>;

  // Embedding model
  embedStatus(): Promise<{ model: string; installed: boolean }>;
  embedRequirements(): Promise<EmbedRequirements>;
  embedState(): Promise<EmbedState>;
  installEmbed(onProgress: (s: EmbedState) => void): void;
  onEmbedProgress(cb: (s: EmbedState) => void): Unsubscribe;

  // Updates
  checkForUpdate(): Promise<UpdateStatus>;
  downloadUpdate(): Promise<UpdateStatus>;
  cancelUpdate(): Promise<boolean>;
  installUpdate(): Promise<void>;
  onUpdateStatus(cb: (msg: UpdateStatus) => void): Unsubscribe;

  // Application menu
  setMenuContext(ctx: { projectId?: string | null; projectName?: string | null }): void;
  onMenuAction(
    cb: (msg: { action: string; section?: string } & Record<string, unknown>) => void
  ): Unsubscribe;

  // Ollama + Chroma
  ollamaStatus(): Promise<{ ok: boolean; host: string; error?: string }>;
  ollamaProbe(): Promise<{
    state: OllamaSetupState;
    host: string;
    installPath: string | null;
  }>;
  ollamaStart(): Promise<{ ok: boolean; error?: string }>;
  ollamaOpenDownload(): Promise<void>;
  chromaStatus(): Promise<{ ok: boolean; host: string }>;
  startupDeps(): Promise<StartupDepsReport>;
  startupRetry(): Promise<StartupDepsReport>;
  listModels(): Promise<string[]>;
  modelInfo(model: string): Promise<number>;
  modelsSystem(): Promise<{ totalRamGB: number }>;
  modelsCatalog(): Promise<ModelCatalogEntry[]>;
  modelsSearch(query: string, installedOnly?: boolean): Promise<ModelCatalogEntry[]>;
  summarizeChat(model: string, messages: ChatMessage[], projectId?: string | null): Promise<string>;

  // Projects
  listProjects(): Promise<ProjectSummary[]>;
  getProject(id: string): Promise<PublicProject | null>;
  createProject(data: Partial<Project> & { folderBase?: string; folderPath?: string }): Promise<Project | null>;
  updateProject(id: string, patch: Partial<Project>): Promise<Project | null>;
  setProjectDefaultUseTools(id: string, enabled: boolean): Promise<PublicProject | null>;
  deleteProject(id: string): Promise<boolean>;

  // Project folder on disk
  pfilesDefaultBase(): Promise<string>;
  pfilesPickFolder(): Promise<string | null>;
  pfilesList(projectId: string): Promise<{ dir: string | null; files: ProjectFileEntry[] }>;
  graphSummary(projectId: string): Promise<GraphSummary>;
  pfilesRead(projectId: string, name: string): Promise<ProjectFileRead | null>;
  pfilesPreview(projectId: string, name: string): Promise<FilePreview>;
  pfilesSaveMd(projectId: string, title: string, markdown: string): Promise<GeneratedFile>;
  pfilesSavePdf(projectId: string, title: string, html: string, text: string): Promise<GeneratedFile>;
  pfilesReveal(projectId: string): Promise<boolean>;
  pfilesShow(dir: string, name: string): Promise<boolean>;
  /** Read a generated file by folder, for chats with no project. */
  pfilesReadGenerated(dir: string, name: string): Promise<ProjectFileRead | null>;
  /** Preview a generated docx/pptx by folder, for chats with no project. */
  pfilesPreviewGenerated(dir: string, name: string): Promise<FilePreview>;
  pfilesOpen(dir: string, name: string): Promise<boolean>;
  pfilesAppsFor(
    dir: string,
    name: string
  ): Promise<{ defaultApp: OpenApp | null; apps: OpenApp[] }>;
  pfilesOpenWith(dir: string, name: string, appId: string): Promise<boolean>;
  pfilesExists(dir: string, name: string): Promise<boolean>;
  pfilesSetLocation(projectId: string, dir: string): Promise<string | null>;

  // Artifacts (standalone docs + project folders)
  artifactsListRoots(): Promise<ArtifactRoot[]>;
  artifactsListFiles(dir: string): Promise<ProjectFileEntry[]>;
  artifactsDelete(dir: string, name: string): Promise<boolean>;

  // Recents
  recentsList(limit?: number): Promise<RecentEntry[]>;

  // Standalone chats
  listChats(): Promise<ChatSummary[]>;
  getChat(id: string): Promise<StandaloneChat | null>;
  createChat(data: Partial<StandaloneChat>): Promise<StandaloneChat>;
  updateChat(id: string, patch: Partial<StandaloneChat>): Promise<StandaloneChat | null>;
  deleteChat(id: string): Promise<boolean>;

  titleChat(model: string, messages: ChatMessage[], projectId?: string | null): Promise<string>;

  // Folders
  listFolders(projectId: string): Promise<ProjectFolder[]>;
  addFolder(projectId: string, name: string): Promise<ProjectFolder | null>;
  renameFolder(projectId: string, folderId: string, name: string): Promise<ProjectFolder | null>;
  removeFolder(projectId: string, folderId: string): Promise<boolean>;

  // Threads
  listThreads(projectId: string): Promise<ThreadSummary[]>;
  getThread(projectId: string, threadId: string): Promise<ProjectThread | null>;
  createThread(projectId: string, data?: Partial<ProjectThread>): Promise<ProjectThread | null>;
  updateThread(
    projectId: string,
    threadId: string,
    patch: Partial<ProjectThread>
  ): Promise<ProjectThread | null>;
  deleteThread(projectId: string, threadId: string): Promise<boolean>;

  // Context references
  addContext(
    projectId: string,
    file: FileUpload,
    onProgress: (progress: ContextProgress) => void
  ): Promise<ContextAddResult>;
  removeContext(projectId: string, contextId: string): Promise<boolean>;
  /** Read a document as plain text, to attach it to a chat. */
  readFileText(file: FileUpload): Promise<FileTextResult>;

  // Dev tools of a project
  dev<K extends DevMethod>(
    method: K,
    projectId: string,
    args: DevMethods[K]["args"]
  ): Promise<DevMethods[K]["result"]>;
  onDevProgress(cb: (progress: DevProgress) => void): () => void;
  onMlEvent(cb: (event: MlEvent) => void): () => void;

  /**
   * Streaming chat. onChunk(text) fires per token; resolves when done.
   * onReplace(text), if provided, fires when the main process rewrites the
   * accumulated reply in place (e.g. stripping recovered tool-call JSON so
   * the visible/persisted reply doesn't keep the pasted JSON).
   */
  chat(
    payload: ChatPayload,
    onChunk: (text: string) => void,
    onId?: (id: string) => void,
    onReplace?: (text: string) => void
  ): Promise<{
    full: string;
    usage: ChatUsage;
    stopped?: boolean;
    stopReason?: "memory";
    killPercent?: number;
  }>;

  // Model management
  deleteModel(model: string): Promise<boolean>;
  pullModel(model: string, onProgress: (p: PullProgress) => void): Promise<void>;
  cancelPullModel(model: string): void;
}

interface Window {
  api: AnyLmApi;
}

declare const api: AnyLmApi;
