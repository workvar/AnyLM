// What a Dev tools panel provides, and what it can ask of the workspace.
interface Workspace {
  /** Open another panel, optionally telling it what to show. */
  show(panel: string, target?: unknown): void;
}

interface Panel {
  id: string;
  title: string;
  /** One sentence under the title. */
  help: string;
  /** Extra class on the tab's page, for screens styled as a group. */
  className?: string;
  /** Keep what was typed when you come back to the tab. */
  keep?: boolean;
  /** Fill `body`. May return a function that runs when the panel closes. */
  render(body: UiElement, workspace: Workspace, target?: any): void | (() => void) | Promise<void | (() => void)>;
}

/** Tells the editor which file and line to open. */
interface FileTarget {
  path: string;
  line?: number;
}

export type { Panel, Workspace, FileTarget };
