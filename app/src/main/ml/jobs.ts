// One heavy job at a time (installing, downloading, training, exporting), so
// two of them never fight over the GPU and memory. The window hears about every
// change on the "ml:event" channel.
import { newId } from "../db";
import { appWindow } from "../window";

interface JobHandle {
  job: MlJob;
  update(text: string, done?: number, total?: number): void;
  /** What Stop does for this job. */
  onStop(stop: () => void): void;
  finish(): void;
}

let current: { handle: JobHandle; stop: (() => void) | null } | null = null;

function broadcast(event: MlEvent): void {
  const win = appWindow();
  if (win && !win.isDestroyed()) win.webContents.send("ml:event", event);
}

function claim(kind: MlJobKind, label: string, projectId: string | null): JobHandle {
  if (current) throw new Error(`${current.handle.job.label} is still running. Wait for it to finish, or stop it.`);
  const job: MlJob = { id: newId(), kind, label, projectId, text: "Starting" };
  const handle: JobHandle = {
    job,
    update(text, done, total) {
      Object.assign(job, { text, done, total });
      broadcast({ projectId, job: { ...job } });
    },
    onStop(stop) {
      if (current?.handle === handle) current.stop = stop;
    },
    finish() {
      if (current?.handle !== handle) return;
      current = null;
      broadcast({ projectId, job: null });
    },
  };
  current = { handle, stop: null };
  broadcast({ projectId, job: { ...job } });
  return handle;
}

/** Runs `work` as the current job, and always releases it. */
async function withJob<T>(kind: MlJobKind, label: string, projectId: string | null, work: (handle: JobHandle) => Promise<T>): Promise<T> {
  const handle = claim(kind, label, projectId);
  try {
    return await work(handle);
  } finally {
    handle.finish();
  }
}

function currentJob(): MlJob | null {
  return current ? { ...current.handle.job } : null;
}

function cancel(): boolean {
  if (!current?.stop) return false;
  current.stop();
  return true;
}

export { broadcast, claim, withJob, currentJob, cancel };
export type { JobHandle };
