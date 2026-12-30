// Chat turns in progress, each with an abort signal. Stopping a turn aborts
// the model request and any running command, not just the loop around them.
const active = new Map<string, AbortController>();

function begin(id: string): AbortSignal {
  const controller = new AbortController();
  active.set(id, controller);
  return controller.signal;
}

function cancel(id: string): void {
  active.get(id)?.abort();
}

function end(id: string): void {
  active.delete(id);
}

export { begin, cancel, end };
