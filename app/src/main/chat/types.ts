// Shapes shared by the modules that make up one chat turn.
type Send = (channel: string, payload: unknown) => void;
type Act = (event: ActivityEvent) => void;

interface ToolInfo {
  name: string;
  description: string;
}

interface AskPayload {
  question: string;
  options?: string[];
  recommended?: string;
}

type Confirm = (tool: ToolInfo, args: Record<string, unknown>) => Promise<boolean>;
type Ask = (payload: AskPayload) => Promise<string | null>;

interface ChatRequest extends ChatPayload {
  id: string;
}

interface Attachments {
  docs: Array<{ name: string; text: string }>;
  images: string[];
}

/** Model tokens spent so far, across every call the turn makes. */
interface TokenCount {
  prompt: number;
  completion: number;
}

/** Everything one turn needs, assembled once in chat/index.ts. */
interface Turn {
  id: string;
  model: string;
  /** Context window requested from Ollama for this turn's main model. */
  numCtx: number;
  project: Project | null;
  threadId: string | null;
  messages: ChatMessage[];
  lastUser: ChatMessage | null;
  attachments: Attachments;
  useTools: boolean;
  skillOverrides: string[];
  signal: AbortSignal;
  send: Send;
  act: Act;
  confirm: Confirm;
  ask: Ask;
  warnings: string[];
  tokens: TokenCount;
  toolsRun: number;
}

/** The prompt and tools built for a turn. */
interface Prepared {
  /** Messages sent to the model: system block, then the fitted conversation. */
  full: ChatMessage[];
  /** Tool guidance repeated to multi-agent workers. */
  toolInstructions: string;
  toolDefs: OllamaToolDef[] | null;
  skillToolAllow: Set<string> | null;
  /** The user asked for a document this turn. */
  wantsDocument: boolean;
  /** Format the user named outright; overrules the model's own choice. */
  explicitFormat: string | null;
  projectCoding: boolean;
  docsNote: string | null;
}

export type {
  Act,
  Ask,
  AskPayload,
  Attachments,
  ChatRequest,
  Confirm,
  Prepared,
  Send,
  TokenCount,
  ToolInfo,
  Turn,
};
