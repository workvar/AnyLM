// The "thinking / reasoning / writing" status shown while a model call runs.
import { createThoughtTimer } from "../activity";
import type { Act } from "./types";

type Piece = { content?: string; thinking?: string };

interface Listener {
  /** True once any reasoning or reply text has arrived. */
  started: () => boolean;
  onPiece: (piece: Piece) => void;
}

function createPhases(act: Act) {
  const timer = createThoughtTimer();
  let open = false;

  const start = () => {
    timer.start();
    open = true;
    act({ kind: "thinking", phase: "start" });
  };

  const end = () => {
    if (!open) return;
    open = false;
    act({ kind: "thinking", phase: "end", ms: timer.end() });
  };

  /** Follow one streamed reply, passing its text to `onText`. */
  const listen = (writingStatus: string, onText: (text: string) => void): Listener => {
    let reasoning = false;
    let writing = false;
    return {
      started: () => reasoning || writing,
      onPiece: ({ content, thinking }) => {
        if (thinking && !reasoning) {
          reasoning = true;
          end();
          act({ kind: "status", text: "Reasoning…" });
        }
        if (!content) return;
        if (!writing) {
          writing = true;
          end();
          act({ kind: "status", text: writingStatus });
        }
        onText(content);
      },
    };
  };

  return { start, end, listen, totalMs: timer.totalMs };
}

type Phases = ReturnType<typeof createPhases>;

// Mirrors renderer/js/activity-store.buildSummary; keep the two in step.
function summaryOf(thoughtMs: number, toolCount: number): string {
  const thought =
    thoughtMs < 1500 ? "Thought briefly" : `Thought for ${Math.round(thoughtMs / 1000)}s`;
  if (!toolCount) return thought;
  return `Used ${toolCount} tool${toolCount === 1 ? "" : "s"} · ${thought.toLowerCase()}`;
}

export { createPhases, summaryOf };
export type { Phases };
