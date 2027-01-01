// CSV and TSV parsing: quoted fields, embedded newlines, and the separators
// spreadsheet programs use in different regions.
const CANDIDATES = [",", ";", "\t", "|"];

/** The separator that occurs most in the first line, outside quotes. */
function sniffDelimiter(text: string): string {
  const firstLine = text.slice(0, 10_000).replace(/"[^"]*"/g, "").split(/\r?\n/, 1)[0] || "";
  let best = ",";
  let most = 0;
  for (const candidate of CANDIDATES) {
    const count = firstLine.split(candidate).length - 1;
    if (count > most) [best, most] = [candidate, count];
  }
  return best;
}

function parseCsv(input: string, delimiter = sniffDelimiter(input)): string[][] {
  const text = input.replace(/\r\n?/g, "\n");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') field += c;
      else if (text[i + 1] === '"') field += text[i++];
      else quoted = false;
    } else if (c === '"' && !field) {
      quoted = true;
    } else if (c === delimiter || c === "\n") {
      row.push(field);
      field = "";
      if (c === "\n") {
        rows.push(row);
        row = [];
      }
    } else {
      field += c;
    }
  }
  if (field || row.length) rows.push([...row, field]);
  return rows;
}

export { parseCsv, sniffDelimiter };
