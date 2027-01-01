// Which project and feature a model call belongs to. Set once where work
// starts (a chat turn, a Dev tools call) and read where Ollama is called, so
// the calls in between need no extra arguments.
import { AsyncLocalStorage } from "async_hooks";

interface UsageScope {
  projectId: string | null;
  source: string;
}

const scopes = new AsyncLocalStorage<UsageScope>();

function withUsage<T>(scope: UsageScope, work: () => T): T {
  return scopes.run(scope, work);
}

function currentScope(): UsageScope {
  return scopes.getStore() || { projectId: null, source: "App" };
}

export { withUsage, currentScope, type UsageScope };
