// Calls into the main process for the project that is open.
import { state } from "../state.js";

export function projectId(): string {
  return state.viewProject?.id || "";
}

export function call<K extends DevMethod>(
  method: K,
  args: DevMethods[K]["args"]
): Promise<DevMethods[K]["result"]> {
  return window.api.dev(method, projectId(), args);
}

export const listItems = <K extends DevItemKind>(kind: K) =>
  call("items.list", { kind }) as Promise<DevItem<DevItemData[K]>[]>;

export const saveItem = <K extends DevItemKind>(kind: K, data: DevItemData[K], id?: string) =>
  call("items.save", { kind, data, id }) as Promise<DevItem<DevItemData[K]>>;

export const removeItem = (kind: DevItemKind, id: string) => call("items.remove", { kind, id });

/** Follow progress messages of one tool. Returns a function that stops. */
export function onProgress(scope: string, show: (progress: DevProgress) => void): () => void {
  const id = projectId();
  return window.api.onDevProgress((p) => {
    if (p.scope === scope && p.projectId === id) show(p);
  });
}
