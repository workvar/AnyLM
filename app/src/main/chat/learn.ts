// Learns facts from finished project chats into the knowledge graph.
//
// Extraction is a model call, and Ollama usually runs one request per model at
// a time, so it must never hold up a reply. Jobs wait until chats have been
// quiet for a moment; a new turn interrupts the current job, which is retried
// at the next quiet moment.
import * as graph from "../graph";
import * as store from "../store";

const QUIET_MS = 4000;
const MAX_JOBS = 20;

interface Job {
  projectId: string;
  threadId: string | null;
  model: string;
  userText: string;
  assistantText: string;
}

const jobs: Job[] = [];
let busyTurns = 0;
let timer: ReturnType<typeof setTimeout> | null = null;
let running: AbortController | null = null;

function schedule(): void {
  if (timer) clearTimeout(timer);
  timer = null;
  if (busyTurns || running || !jobs.length) return;
  timer = setTimeout(() => void runNext(), QUIET_MS);
}

async function runNext(): Promise<void> {
  timer = null;
  const job = jobs.shift();
  if (!job) return;
  const controller = new AbortController();
  running = controller;
  try {
    // The project may have been deleted while the job waited.
    if (store.get(job.projectId)) await graph.remember({ ...job, signal: controller.signal });
  } catch (e) {
    console.warn(`[learn] ${(e as Error).message}`);
  }
  if (controller.signal.aborted) jobs.unshift(job);
  running = null;
  schedule();
}

function add(job: Job): void {
  jobs.push(job);
  if (jobs.length > MAX_JOBS) jobs.shift();
  schedule();
}

function turnStarted(): void {
  busyTurns += 1;
  if (timer) clearTimeout(timer);
  timer = null;
  running?.abort();
}

function turnEnded(): void {
  busyTurns = Math.max(0, busyTurns - 1);
  schedule();
}

export { add, turnStarted, turnEnded };
