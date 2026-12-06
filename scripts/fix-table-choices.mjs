// Rewrites options that were imported as a table squashed into one line
// ("Temperature: P = Q = R, Heat content: P > Q > R", "P: Gas; Q: Solid")
// into the row form the portal draws as a table (src/lib/table-text.ts):
//
//   Temperature: P = Q = R | Heat content: P > Q > R
//
// A question is touched only when every one of its options splits into the
// same columns, in the same order. A bilingual option written as a whole
// "Malay row / English row" becomes one row with each cell paired:
//
//   P: Serangga; Q: Angin / P: Insects; Q: Wind
//   -> P: Serangga / Insects | Q: Angin / Wind
//
// Before writing, the old text of every changed option is saved to
// scripts/backups/, so a change can be put back.
//
// Usage:
//   node scripts/fix-table-choices.mjs --dry-run
//   node scripts/fix-table-choices.mjs
import "dotenv/config";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createClient } from "@libsql/client";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DRY_RUN = process.argv.includes("--dry-run");

const db = createClient({
  url: process.env.TURSO_DATABASE_URL.replace(/^libsql:\/\//, "https://"),
  authToken: process.env.TURSO_AUTH_TOKEN,
});

// A column name: short, and without the separators themselves.
const HEAD = "[^:;,|]{1,60}: ";
const SPLITTERS = {
  "|": /\s*\|\s*/,
  ";": new RegExp(`; (?=${HEAD})`),
  ",": new RegExp(`, (?=${HEAD})`),
};

/** "A: x; B: y" -> [["A","x"],["B","y"]], or null if any piece has no column. */
function cells(text, sep) {
  const parts = text.trim().split(SPLITTERS[sep]);
  if (parts.length < 2) return null;
  const out = parts.map((p) => p.match(/^(.+?): ([\s\S]+)$/));
  if (out.some((m) => !m)) return null;
  return out.map((m) => [m[1].trim(), m[2].trim()]);
}

const pair = (a, b) => (a === b ? a : `${a} / ${b}`);

// Options the rules above cannot split well, written out by hand, in order.
// prettier-ignore
const MANUAL = {
  // Both columns were headed "Takat beku: ..." with the substance inside the value.
  "be6ddfd1-955c-46fe-8bd2-0febe19ae45b": [
    "Takat beku air tulen / Freezing point of pure water: Di bawah 0°C / Below 0°C | Takat beku larutan garam / Freezing point of salt solution: 0°C",
    "Takat beku air tulen / Freezing point of pure water: Melebihi 0°C / Above 0°C | Takat beku larutan garam / Freezing point of salt solution: 0°C",
    "Takat beku air tulen / Freezing point of pure water: 0°C | Takat beku larutan garam / Freezing point of salt solution: Di bawah 0°C / Below 0°C",
    "Takat beku air tulen / Freezing point of pure water: 0°C | Takat beku larutan garam / Freezing point of salt solution: Melebihi 0°C / Above 0°C",
  ],
  // Columns separated by a full stop.
  "94f29dbc-5bba-4de4-91c0-92d99b3ff98b": [
    "Contrapositive: If 12 - 3 ≠ 9, then 12 - 3 x 5 ≠ 45 | Truth value: True",
    "Contrapositive: If 12 - 3 ≠ 9, then 12 - 3 x 5 ≠ 45 | Truth value: False",
    "Contrapositive: If 12 - 3 x 5 ≠ 45, then 12 - 3 ≠ 9 | Truth value: True",
    "Contrapositive: If 12 - 3 x 5 ≠ 45, then 12 - 3 ≠ 9 | Truth value: False",
  ],
};

/** One option -> its cells, splitting a "Malay row / English row" first. */
function parseOption(text, sep, bilingual) {
  if (bilingual) {
    const halves = text.split(" / ");
    for (let k = 1; k < halves.length; k++) {
      const ms = cells(halves.slice(0, k).join(" / "), sep);
      const en = cells(halves.slice(k).join(" / "), sep);
      if (ms && en && ms.length === en.length) {
        return ms.map(([h, v], j) => [pair(h, en[j][0]), pair(v, en[j][1])]);
      }
    }
  }
  return cells(text, sep);
}

function convert(texts, bilingual) {
  for (const sep of ["|", ";", ","]) {
    const parsed = texts.map((t) => parseOption(t, sep, bilingual));
    if (parsed.some((p) => !p)) continue;
    const heads = parsed[0].map(([h]) => h);
    const same = parsed.every((p) => p.length === heads.length && p.every(([h], j) => h === heads[j]));
    if (same) return parsed.map((p) => p.map(([h, v]) => `${h}: ${v}`).join(" | "));
  }
  return null;
}

const rows = (
  await db.execute(`SELECT c.id, c.text, c.questionId, c."order", s.title, s.bilingual
                    FROM Choice c JOIN Question q ON q.id = c.questionId
                    JOIN QuestionSet s ON s.id = q.questionSetId
                    ORDER BY s.title, c.questionId, c."order"`)
).rows;
const byQuestion = new Map();
for (const r of rows) {
  if (!byQuestion.has(r.questionId)) byQuestion.set(r.questionId, []);
  byQuestion.get(r.questionId).push(r);
}

const changes = [];
const unsure = [];
for (const [qid, opts] of byQuestion) {
  const texts = opts.map((o) => o.text);
  if (MANUAL[qid]) {
    if (MANUAL[qid].length !== opts.length) throw new Error(`${qid}: ${opts.length} options, ${MANUAL[qid].length} written`);
    if (opts.some((o, i) => o.text !== MANUAL[qid][i])) changes.push({ qid, title: opts[0].title, opts, next: MANUAL[qid] });
    continue;
  }
  // Only options that look like "Column: value" with a separator: two or
  // more column names in the first option.
  const looksTabular = texts.every((t) => (t.match(new RegExp(`(^|[;,|] )${HEAD}`, "g")) ?? []).length >= 2);
  if (!looksTabular) continue;
  const next = convert(texts, !!opts[0].bilingual);
  if (!next) {
    unsure.push({ qid, title: opts[0].title, texts });
    continue;
  }
  const changed = opts.filter((o, i) => o.text !== next[i]);
  if (changed.length) changes.push({ qid, title: opts[0].title, opts, next });
}

for (const c of changes) {
  console.log(`\n# ${c.title} :: ${c.qid}`);
  c.opts.forEach((o, i) => {
    if (o.text !== c.next[i]) console.log(`  - ${o.text}\n  + ${c.next[i]}`);
  });
}
console.log(`\n${changes.length} questions to rewrite`);
if (unsure.length) {
  console.log(`${unsure.length} look like tables but did not split cleanly - left alone:`);
  for (const u of unsure) console.log(`  ${u.title} :: ${u.qid}\n    ${u.texts.join("\n    ")}`);
}

if (DRY_RUN) process.exit(0);

const backupDir = path.join(HERE, "backups");
fs.mkdirSync(backupDir, { recursive: true });
const backup = path.join(backupDir, `table-choices-${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
fs.writeFileSync(
  backup,
  JSON.stringify(changes.flatMap((c) => c.opts.map((o) => ({ id: o.id, text: o.text }))), null, 1)
);

const statements = changes.flatMap((c) =>
  c.opts
    .map((o, i) => ({ o, text: c.next[i] }))
    .filter(({ o, text }) => o.text !== text)
    .map(({ o, text }) => ({ sql: "UPDATE Choice SET text = ? WHERE id = ?", args: [text, o.id] }))
);
await db.batch(statements, "write");
console.log(`\nrewrote ${statements.length} options; old text saved to ${path.relative(process.cwd(), backup)}`);
