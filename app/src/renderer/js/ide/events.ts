// Tells the explorer, status bar and open files that project files may have
// changed: after an AI's tool ran, after your own changes, and on returning.
type Listener = () => void;

const listeners: Listener[] = [];
let waiting: ReturnType<typeof setTimeout> | null = null;

export function onFilesChanged(run: Listener): void {
  listeners.push(run);
}

/** Several changes close together cause one refresh. */
export function filesChanged(): void {
  if (waiting) return;
  waiting = setTimeout(() => {
    waiting = null;
    for (const run of listeners) run();
  }, 150);
}

export function initFileEvents(): void {
  window.api.onActivity((e) => {
    if (e.kind === "tool" && e.status === "done") filesChanged();
  });
  window.api.onFileGenerated(() => filesChanged());
  window.addEventListener("focus", filesChanged);
}
