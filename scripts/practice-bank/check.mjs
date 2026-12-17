// Checks practice-bank chapter files before they are imported.
//
//   node scripts/practice-bank/check.mjs scripts/practice-bank/chemistry/form4-ch01.json [...more files]
//
// A chapter file:
//   { "subject": "Chemistry", "form": 4, "chapter": 1, "chapterName": "Introduction to Chemistry",
//     "questions": [ { "subtopic": "1.1 ...", "body": "...", "options": ["", "", "", ""],
//                      "answer": "A", "explanation": "..." } ] }
import fs from "fs";

const files = process.argv.slice(2);
let failed = false;
for (const f of files) {
  const errors = [];
  let d;
  try {
    d = JSON.parse(fs.readFileSync(f, "utf8"));
  } catch (e) {
    console.log(`${f}: not valid JSON - ${e.message}`);
    failed = true;
    continue;
  }
  for (const k of ["subject", "form", "chapter", "chapterName"]) if (!d[k]) errors.push(`missing ${k}`);
  const qs = d.questions ?? [];
  if (qs.length !== 100) errors.push(`${qs.length} questions, need exactly 100`);
  const seen = new Map();
  const letters = { A: 0, B: 0, C: 0, D: 0 };
  const subs = {};
  qs.forEach((q, i) => {
    const at = `Q${i + 1}`;
    if (!q.subtopic?.trim()) errors.push(`${at}: no subtopic`);
    if (!q.body?.trim()) errors.push(`${at}: no body`);
    if (!q.explanation?.trim()) errors.push(`${at}: no explanation`);
    if (!Array.isArray(q.options) || q.options.length !== 4) errors.push(`${at}: needs 4 options`);
    else {
      if (new Set(q.options.map((o) => o.trim().toLowerCase())).size !== 4) errors.push(`${at}: options repeat`);
      if (q.options.some((o) => !o?.trim())) errors.push(`${at}: empty option`);
      if (q.options.some((o) => /^[A-D][.)]\s/.test(o))) errors.push(`${at}: option starts with its own letter`);
    }
    if (!["A", "B", "C", "D"].includes(q.answer)) errors.push(`${at}: answer must be A-D`);
    else letters[q.answer]++;
    if (/[$\\]|\*\*/.test(q.body + q.explanation + (q.options ?? []).join(""))) errors.push(`${at}: LaTeX/markdown left in text`);
    const key = (q.body ?? "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
    if (seen.has(key)) errors.push(`${at}: same body as Q${seen.get(key)}`);
    seen.set(key, i + 1);
    subs[q.subtopic] = (subs[q.subtopic] ?? 0) + 1;
  });
  for (const [l, n] of Object.entries(letters)) if (qs.length === 100 && (n < 18 || n > 32)) errors.push(`answer ${l} used ${n} times (keep 18-32)`);
  console.log(`${f}: ${qs.length} questions, answers ${JSON.stringify(letters)}, subtopics ${JSON.stringify(subs)}`);
  for (const e of errors) console.log(`  ERROR ${e}`);
  if (errors.length) failed = true;
}
process.exit(failed ? 1 : 0);
