// Excel stores dates as day counts and marks them only through the cell's
// number format, so the styles sheet decides which numbers are dates.
import { attribute } from "./xml";

const DAY_MS = 86_400_000;
const BUILTIN_DATE = new Set([14, 15, 16, 17, 18, 19, 20, 21, 22, 45, 46, 47]);

/** Whether a custom format such as `yyyy-mm-dd` shows a date or time. */
function isDateFormat(code: string): boolean {
  // Ignore quoted text, escaped characters, and [Red]-style sections.
  const bare = code.replace(/"[^"]*"|\\.|\[[^\]]*\]/g, "");
  return /[ymdhs]/i.test(bare) && !/[#0?]/.test(bare.replace(/s\.0+/gi, "s"));
}

/** Indexes of the cell styles that show dates. */
function dateStyles(stylesXml: string): Set<number> {
  const custom = new Map<number, string>();
  for (const [, tag] of stylesXml.matchAll(/<numFmt\s([^>]*)>/g)) {
    custom.set(Number(attribute(tag, "numFmtId")), attribute(tag, "formatCode"));
  }
  const cellFormats = /<cellXfs[^>]*>([\s\S]*?)<\/cellXfs>/.exec(stylesXml)?.[1] || "";
  const found = new Set<number>();
  [...cellFormats.matchAll(/<xf\s([^>]*)>/g)].forEach(([, tag], index) => {
    const id = Number(attribute(tag, "numFmtId"));
    const code = custom.get(id);
    if (code != null ? isDateFormat(code) : BUILTIN_DATE.has(id)) found.add(index);
  });
  return found;
}

/** An Excel day count as `2026-03-31`, `2026-03-31 14:30`, or `14:30`. */
function formatDate(value: number, uses1904: boolean): string {
  // Round to the minute first, so 23:59:59.9 moves on to the next day.
  const serial = Math.round(value * 1440) / 1440;
  const minutes = Math.round((serial % 1) * 1440);
  const time = `${String(Math.floor(minutes / 60) % 24).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
  if (serial < 1) return time;
  // Excel counts a 29 February 1900 that never existed; day 60 onwards is off by one.
  const days = uses1904 ? serial + 1462 : serial < 60 ? serial + 1 : serial;
  const date = new Date(Date.UTC(1899, 11, 30) + Math.floor(days) * DAY_MS);
  if (Number.isNaN(date.getTime())) return String(serial);
  const day = date.toISOString().slice(0, 10);
  return minutes ? `${day} ${time}` : day;
}

export { dateStyles, formatDate, isDateFormat };
