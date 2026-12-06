/**
 * Tables written as plain text, so a question saved from the admin form can
 * hold one without any markup.
 *
 * In a question body (or explanation), a run of two or more lines with
 * cells separated by " | " is a table, and its first line is the heading
 * row:
 *
 *     Animal | Hearing range (Hz)
 *     Human | 20 – 20 000
 *     Dog | 67 – 45 000
 *
 * An empty cell is fine ("| P | Q" leaves the corner blank). A single line
 * with " | " in it stays text: cell notation such as "Zn(s) | Zn2+(aq)" is
 * not a table.
 *
 * Options laid out as a table in the paper are written one row per option,
 * each cell headed by its column, and every option with the same columns:
 *
 *     Rod cell: Sensitive to light intensity | Cone cell: Sensitive to colour
 *
 * Options with " | " cells but no column names are still a table, just one
 * without a heading row.
 */

export type TextBlock = { kind: "text"; text: string } | { kind: "table"; rows: string[][] };

/** A line with at least one " | " cell break, or a blank first or last cell. */
function isTableRow(line: string): boolean {
  const t = line.trim();
  return /\s\|\s/.test(t) || /^\|\s/.test(t) || /\s\|$/.test(t);
}

function splitCells(line: string): string[] {
  return line.trim().split(/\s*\|\s*/);
}

/** Every row the same width, so the columns line up. */
function squared(rows: string[][]): string[][] {
  const width = Math.max(...rows.map((r) => r.length));
  return rows.map((r) => [...r, ...Array(width - r.length).fill("")]);
}

/** A body split into plain text and the tables inside it, in order. */
export function parseTextBlocks(text: string): TextBlock[] {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const blocks: TextBlock[] = [];
  let prose: string[] = [];
  const flushProse = () => {
    if (prose.length) blocks.push({ kind: "text", text: prose.join("\n") });
    prose = [];
  };

  for (let i = 0; i < lines.length; ) {
    let end = i;
    while (end < lines.length && isTableRow(lines[end])) end++;
    if (end - i >= 2) {
      // Trim the blank line a table usually sits after, or it shows as a gap
      // on top of the table's own margin.
      while (prose.length && prose[prose.length - 1].trim() === "") prose.pop();
      flushProse();
      blocks.push({ kind: "table", rows: squared(lines.slice(i, end).map(splitCells)) });
      i = end;
      while (i < lines.length && lines[i].trim() === "") i++;
    } else {
      prose.push(...lines.slice(i, Math.max(end, i + 1)));
      i = Math.max(end, i + 1);
    }
  }
  flushProse();
  return blocks;
}

/** "Column: value" -> ["Column", "value"]; null when a cell has no column name. */
function headed(cell: string): [string, string] | null {
  const m = cell.match(/^(.+?):\s+([\s\S]*)$/);
  return m ? [m[1].trim(), m[2].trim()] : null;
}

export type ChoiceTable = { headers: string[] | null; rows: string[][] };

/**
 * The options as a table, or null when they are ordinary options. They are a
 * table only when every one of them is a row with the same number of cells.
 */
export function parseChoiceTable(texts: string[]): ChoiceTable | null {
  if (texts.length < 2 || !texts.every(isTableRow)) return null;
  const rows = texts.map(splitCells);
  const width = rows[0].length;
  if (width < 2 || rows.some((r) => r.length !== width)) return null;

  const cells = rows.map((r) => r.map(headed));
  const headers = cells[0].map((c) => c?.[0] ?? null);
  const sameColumns =
    headers.every((h) => h !== null) &&
    cells.every((r) => r.every((c, j) => c !== null && c[0] === headers[j]));
  if (!sameColumns) return { headers: null, rows };
  return { headers: headers as string[], rows: cells.map((r) => r.map((c) => c![1])) };
}

/**
 * One option on its own - the correct answer quoted back - as a one-row
 * table, or null when it is not a table row with named columns.
 */
export function parseChoiceRow(text: string): { headers: string[]; cells: string[] } | null {
  if (!isTableRow(text)) return null;
  const cells = splitCells(text).map(headed);
  if (cells.length < 2 || cells.some((c) => c === null)) return null;
  return { headers: cells.map((c) => c![0]), cells: cells.map((c) => c![1]) };
}
