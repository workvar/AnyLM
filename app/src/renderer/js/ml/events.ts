// Jobs and training runs change in the main process; this passes those changes
// to whichever screen is open, and remembers the job that is running.
const listeners = new Set<(event: MlEvent) => void>();
let job: MlJob | null = null;

export const currentJob = (): MlJob | null => job;

/** Hear every change. Returns a function that stops listening. */
export function onMl(run: (event: MlEvent) => void): () => void {
  listeners.add(run);
  return () => listeners.delete(run);
}

/** Hear the job that runs now, right away and on every change. */
export function onJob(run: (job: MlJob | null) => void): () => void {
  run(job);
  return onMl((event) => {
    if ("job" in event) run(event.job || null);
  });
}

export function initMlEvents(): void {
  window.api.onMlEvent((event) => {
    if ("job" in event) job = event.job || null;
    for (const run of listeners) run(event);
  });
  void window.api
    .dev("ml.setup", "", {})
    .then((setup) => {
      job = job || setup.job;
      for (const run of listeners) run({ projectId: job?.projectId || null, job });
    })
    .catch(() => undefined);
}
