// Line-by-line comparison (Myers' algorithm).
interface DiffOp {
  type: "same" | "add" | "del";
  text: string;
  /** Index in the old and new lines; null where the line does not exist. */
  before: number | null;
  after: number | null;
}

// Past this many changed lines the files have little in common, and an exact
// answer would take too much time and memory.
const MAX_CHANGES = 3000;

function linesOf(text: string | null): string[] {
  if (!text) return [];
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  if (lines[lines.length - 1] === "") lines.pop();
  return lines;
}

/** Furthest-reaching paths for each number of changes, or null past the cap. */
function search(a: string[], b: string[]): Int32Array[] | null {
  const limit = Math.min(a.length + b.length, MAX_CHANGES);
  const offset = limit + 1;
  const reach = new Int32Array(2 * limit + 3);
  const history: Int32Array[] = [];
  for (let d = 0; d <= limit; d++) {
    history.push(reach.slice(offset - d - 1, offset + d + 2));
    for (let k = -d; k <= d; k += 2) {
      const down = k === -d || (k !== d && reach[offset + k - 1] < reach[offset + k + 1]);
      let x = down ? reach[offset + k + 1] : reach[offset + k - 1] + 1;
      while (x < a.length && x - k < b.length && a[x] === b[x - k]) x++;
      reach[offset + k] = x;
      if (x >= a.length && x - k >= b.length) return history;
    }
  }
  return null;
}

function replaceAll(a: string[], b: string[]): DiffOp[] {
  return [
    ...a.map((text, i): DiffOp => ({ type: "del", text, before: i, after: null })),
    ...b.map((text, i): DiffOp => ({ type: "add", text, before: null, after: i })),
  ];
}

function diffMiddle(a: string[], b: string[]): DiffOp[] {
  const history = search(a, b);
  if (!history) return replaceAll(a, b);
  const ops: DiffOp[] = [];
  let x = a.length;
  let y = b.length;
  for (let d = history.length - 1; d >= 0; d--) {
    const at = (k: number) => history[d][k + d + 1];
    const k = x - y;
    const down = k === -d || (k !== d && at(k - 1) < at(k + 1));
    const previousK = down ? k + 1 : k - 1;
    const previousX = d === 0 ? 0 : at(previousK);
    const previousY = d === 0 ? 0 : previousX - previousK;
    while (x > previousX && y > previousY) {
      x--;
      y--;
      ops.push({ type: "same", text: b[y], before: x, after: y });
    }
    if (d === 0) break;
    if (down) ops.push({ type: "add", text: b[--y], before: null, after: y });
    else ops.push({ type: "del", text: a[--x], before: x, after: null });
  }
  return ops.reverse();
}

function diffLines(a: string[], b: string[]): DiffOp[] {
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA--;
    endB--;
  }
  const same = (i: number, j: number): DiffOp => ({ type: "same", text: b[j], before: i, after: j });
  const head = a.slice(0, start).map((_, i) => same(i, i));
  const tail = a.slice(endA).map((_, i) => same(endA + i, endB + i));
  const middle = diffMiddle(a.slice(start, endA), b.slice(start, endB)).map((op) => ({
    ...op,
    before: op.before === null ? null : op.before + start,
    after: op.after === null ? null : op.after + start,
  }));
  return [...head, ...middle, ...tail];
}

export { diffLines, linesOf };
export type { DiffOp };
