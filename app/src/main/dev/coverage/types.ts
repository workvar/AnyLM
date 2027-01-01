/** Times each line ran, by line number starting at 1. */
type LineHits = Map<number, number>;
/** Line hits per file, keyed by the path the report used. */
type Hits = Map<string, LineHits>;

export type { LineHits, Hits };
