// Drag the edges of the side bar and the chat panel. Widths are remembered.
import { el } from "../dom.js";

interface Edge {
  handle: string;
  variable: string;
  min: number;
  max: number;
  start: number;
  /** 1 when dragging right makes it wider, -1 when it makes it narrower. */
  direction: 1 | -1;
}

const EDGES: Edge[] = [
  { handle: "resize-side", variable: "--side-width", min: 180, max: 520, start: 260, direction: 1 },
  { handle: "resize-chat", variable: "--chat-width", min: 320, max: 900, start: 400, direction: -1 },
];
const KEY_STEP = 20;

function setUp({ handle, variable, min, max, start, direction }: Edge): void {
  const bar = el(handle);
  const storageKey = `ide${variable}`;
  let width = Number(localStorage.getItem(storageKey)) || start;
  const apply = (next: number) => {
    width = Math.min(Math.max(next, min), max);
    el("app").style.setProperty(variable, `${width}px`);
    bar.setAttribute("aria-valuenow", String(Math.round(width)));
  };
  const keep = () => localStorage.setItem(storageKey, String(width));
  bar.setAttribute("aria-valuemin", String(min));
  bar.setAttribute("aria-valuemax", String(max));
  apply(width);
  bar.onpointerdown = (e) => {
    const from = e.clientX;
    const before = width;
    bar.setPointerCapture(e.pointerId);
    bar.onpointermove = (move) => apply(before + (move.clientX - from) * direction);
    bar.onpointerup = () => {
      bar.onpointermove = null;
      keep();
    };
    e.preventDefault();
  };
  bar.onkeydown = (e) => {
    const step = e.key === "ArrowRight" ? KEY_STEP : e.key === "ArrowLeft" ? -KEY_STEP : 0;
    if (!step) return;
    apply(width + step * direction);
    keep();
  };
  bar.ondblclick = () => {
    apply(start);
    keep();
  };
}

export function initResize(): void {
  EDGES.forEach(setUp);
}
