const MAX_ROWS = 500;
const TIMEOUT_MS = 30_000;

/** Rows as text. One row past MAX_ROWS means there are more. */
interface RawResult {
  columns: string[];
  rows: Array<Array<string | null>>;
  changes: number | null;
}

export { MAX_ROWS, TIMEOUT_MS };
export type { RawResult };
