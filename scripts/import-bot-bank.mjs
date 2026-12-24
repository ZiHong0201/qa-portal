// Loads quiz-bot questions from scripts/bot-bank/<bot>/<file>.json into the
// BotBankQuestion table. Each question there is a new one written in the
// style of a real exam question already in the portal ("source", a Question
// id), and may reuse that question's diagram ("diagram": true).
//
//   node scripts/import-bot-bank.mjs                    check every file, change nothing
//   node scripts/import-bot-bank.mjs --preview out.html also write a page to review them on
//   node scripts/import-bot-bank.mjs --apply            write them to the database
//
// Add a path (scripts/bot-bank/physics/form4-ch01.json) to work on one file.
// Re-importing a file updates its questions in place (matched by "id"), and
// switches off any of its questions that have since been taken out of it.
// It uses TURSO_DATABASE_URL from .env, which is the live database.
//
// A file with "active": false next to "bot" is loaded switched off: its
// questions are in the table but not handed out until the flag is taken out
// of the file and the file is imported again.
//
// A file looks like:
// {
//   "bot": "physics",
//   "chapter": "Form 4|1",
//   "questions": [
//     {
//       "id": "01",
//       "source": "<Question id it was modelled on>",
//       "topic": "1.1 Physical Quantities",
//       "question": "Which ...?",
//       "choices": ["...", "...", "...", "..."],
//       "answer": "B",
//       "explanation": "...",
//       "diagram": false
//     }
//   ]
// }
import "dotenv/config";
import { createClient } from "@libsql/client";
import { randomUUID } from "crypto";
import { readFileSync, readdirSync, writeFileSync, statSync } from "fs";
import path from "path";

const BANK_DIR = path.join(process.cwd(), "scripts", "bot-bank");
const BOT_SUBJECT = { science: "Science", physics: "Physics", chemistry: "Chemistry", biology: "Biology" };
const LETTERS = ["A", "B", "C", "D"];
// Copies of exam pictures with the leftover question text around them cropped off, by source question id.
const tidied = JSON.parse(readFileSync(path.join(BANK_DIR, "pictures.json"), "utf8"));

const args = process.argv.slice(2);
const apply = args.includes("--apply");
const previewAt = args.includes("--preview") ? args[args.indexOf("--preview") + 1] : null;
const only = args.filter((a, i) => a.endsWith(".json") && args[i - 1] !== "--preview");

const db = createClient({ url: process.env.TURSO_DATABASE_URL, authToken: process.env.TURSO_AUTH_TOKEN });

// The chapters each subject's bot offers, read from src/lib/syllabus.ts so
// the two cannot drift apart.
function syllabusChapters() {
  const src = readFileSync(path.join(process.cwd(), "src", "lib", "syllabus.ts"), "utf8");
  const keys = new Set();
  let subject = null;
  let form = null;
  for (const line of src.split(/\r?\n/)) {
    const s = line.match(/^  (\w+): \{$/);
    if (s) subject = s[1];
    const f = line.match(/^    "(Form \d(?: KP2027)?)": \[$/);
    if (f) form = f[1];
    const c = line.match(/number: (\d+),/);
    if (c && subject && form) keys.add(`${subject}|${form}|${c[1]}`);
  }
  return keys;
}

// Wording that only makes sense with a drawing in front of you.
const POINTS_AT_PICTURE =
  /\b(?:diagram|graph|figure|rajah|graf)\s+(?:shows|below|above|menunjukkan|di bawah|di atas)\b|\b(?:shown|ditunjukkan)\s+(?:below|above|in|di|dalam)\b|\b(?:the|this|berdasarkan|dalam|pada)\s+(?:diagram|graph|figure|rajah|graf)\b/i;

function bankFiles() {
  if (only.length) return only.map((p) => path.resolve(p));
  return readdirSync(BANK_DIR)
    .filter((d) => statSync(path.join(BANK_DIR, d)).isDirectory())
    .flatMap((d) =>
      readdirSync(path.join(BANK_DIR, d))
        .filter((f) => f.endsWith(".json"))
        .map((f) => path.join(BANK_DIR, d, f))
    );
}

const chapters = syllabusChapters();
const problems = [];
const warnings = [];
const loaded = [];

for (const file of bankFiles()) {
  const rel = path.relative(BANK_DIR, file).replace(/\\/g, "/");
  const where = (q) => `${rel}${q ? ` #${q.id}` : ""}`;
  let data;
  try {
    data = JSON.parse(readFileSync(file, "utf8"));
  } catch (err) {
    problems.push(`${rel}: not valid JSON (${err.message})`);
    continue;
  }
  const subject = BOT_SUBJECT[data.bot];
  if (!subject) problems.push(`${rel}: unknown bot "${data.bot}"`);
  if (subject && !chapters.has(`${subject}|${data.chapter}`))
    problems.push(`${rel}: chapter "${data.chapter}" is not in the ${subject} syllabus`);
  if (!Array.isArray(data.questions) || data.questions.length === 0) {
    problems.push(`${rel}: no questions`);
    continue;
  }

  const ids = new Set();
  for (const q of data.questions) {
    const at = where(q);
    if (!q.id || ids.has(q.id)) problems.push(`${at}: missing or repeated id`);
    ids.add(q.id);
    if (!q.question?.trim()) problems.push(`${at}: no question text`);
    if (!q.explanation?.trim()) problems.push(`${at}: no explanation`);
    if (!Array.isArray(q.choices) || q.choices.length !== 4 || q.choices.some((c) => !String(c).trim()))
      problems.push(`${at}: needs exactly 4 non-empty choices`);
    else if (new Set(q.choices.map((c) => String(c).trim())).size !== 4) problems.push(`${at}: two choices are the same`);
    if (!LETTERS.includes(q.answer)) problems.push(`${at}: answer must be A, B, C or D`);
    if (!q.source) problems.push(`${at}: no source question`);
    if (!q.diagram && POINTS_AT_PICTURE.test(q.question ?? ""))
      warnings.push(`${at}: talks about a diagram but has "diagram": false`);
    loaded.push({ ...q, file: rel, bot: data.bot, chapter: data.chapter, active: data.active === false ? 0 : 1, ref: `${rel.replace(/\.json$/, "")}/${q.id}` });
  }
}

// Every source must be a real question, and a reused diagram must exist.
const sourceIds = [...new Set(loaded.map((q) => q.source).filter(Boolean))];
const sources = new Map();
for (let i = 0; i < sourceIds.length; i += 200) {
  const chunk = sourceIds.slice(i, i + 200);
  const res = await db.execute({
    sql: `SELECT q.id, q.body, q.diagramUrl, s.title,
            (SELECT json_group_array(json_object('t', c.text, 'ok', c.isCorrect)) FROM Choice c WHERE c.questionId = q.id) AS choices
          FROM Question q JOIN QuestionSet s ON s.id = q.questionSetId WHERE q.id IN (${chunk.map(() => "?").join(",")})`,
    args: chunk,
  });
  for (const r of res.rows) sources.set(r.id, r);
}
for (const q of loaded) {
  const src = sources.get(q.source);
  if (q.source && !src) problems.push(`${q.ref}: source question ${q.source} not found`);
  if (q.diagram && src && !src.diagramUrl) problems.push(`${q.ref}: "diagram": true but its source has no diagram`);
  // The bots show a tidied copy where there is one; the exam question keeps its own picture.
  q.diagramUrl = q.diagram && src ? (tidied[q.source] ?? src.diagramUrl) : null;
}

const esc = (s) =>
  String(s ?? "").replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);

if (previewAt) {
  const cards = loaded.map((q) => {
    const src = sources.get(q.source);
    const srcChoices = src ? JSON.parse(src.choices) : [];
    return `<article>
  <h2>${esc(q.ref)} <small>${esc(q.topic)}</small></h2>
  <div class="cols">
    <div><h3>New question</h3>
      <p>${esc(q.question).replace(/\n/g, "<br>")}</p>
      ${q.diagramUrl ? `<img src="${esc(q.diagramUrl)}">` : ""}
      <ol type="A">${q.choices.map((c, i) => `<li${LETTERS[i] === q.answer ? ' class="ok"' : ""}>${esc(c)}</li>`).join("")}</ol>
      <p class="ex">${esc(q.explanation).replace(/\n/g, "<br>")}</p>
    </div>
    <div class="src"><h3>Exam question it is based on <small>${esc(src?.title)}</small></h3>
      <p>${esc(src?.body).replace(/\n/g, "<br>")}</p>
      ${src?.diagramUrl ? `<img src="${esc(src.diagramUrl)}">` : ""}
      <ol type="A">${srcChoices.map((c) => `<li${c.ok ? ' class="ok"' : ""}>${esc(c.t)}</li>`).join("")}</ol>
    </div>
  </div>
</article>`;
  });
  writeFileSync(
    previewAt,
    `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Quiz bot question bank</title><style>
body{font:15px/1.5 system-ui,sans-serif;max-width:1100px;margin:2rem auto;padding:0 1rem;color:#1f2937}
article{border:1px solid #e5e7eb;border-radius:12px;padding:1rem 1.25rem;margin:1rem 0}
h2{font-size:1rem;margin:0 0 .5rem}h2 small,h3 small{font-weight:400;color:#6b7280}
h3{font-size:.85rem;text-transform:uppercase;letter-spacing:.04em;color:#0369a1;margin:.25rem 0}
.cols{display:grid;grid-template-columns:1fr 1fr;gap:1.5rem}.src{color:#4b5563;border-left:3px solid #e5e7eb;padding-left:1rem}
img{max-width:100%;border:1px solid #e5e7eb;border-radius:8px}li.ok{font-weight:600;color:#047857}.ex{color:#4b5563;font-size:.9rem}
@media(max-width:800px){.cols{grid-template-columns:1fr}}
</style></head><body><h1>Quiz bot question bank: ${loaded.length} questions</h1>
<p>Each new question is on the left, with its answer in green. The real exam question it is based on is on the right.</p>
${cards.join("\n")}</body></html>`
  );
  console.log(`Preview written to ${previewAt}`);
}

for (const w of warnings) console.log(`warning: ${w}`);
if (problems.length) {
  for (const p of problems) console.log(`problem: ${p}`);
  console.log(`\n${problems.length} problem(s); nothing imported.`);
  process.exit(1);
}

const byFile = Object.groupBy(loaded, (q) => q.file);
for (const [file, qs] of Object.entries(byFile)) {
  console.log(`${file}: ${qs.length} questions (${qs.filter((q) => q.diagramUrl).length} with a diagram)${qs[0]?.active === 0 ? ", switched off" : ""}`);
}
if (!apply) {
  console.log("\nChecked only. Run with --apply to write them to the database.");
  process.exit(0);
}

const now = new Date().toISOString();
for (const [file, qs] of Object.entries(byFile)) {
  const prefix = `${file.replace(/\.json$/, "")}/`;
  const statements = qs.map((q) => ({
    sql: `INSERT INTO BotBankQuestion (id, ref, bot, chapter, sourceId, topic, body, choices, correctIndex, explanation, diagramUrl, active, createdAt, updatedAt)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(ref) DO UPDATE SET bot = excluded.bot, chapter = excluded.chapter, sourceId = excluded.sourceId,
            topic = excluded.topic, body = excluded.body, choices = excluded.choices, correctIndex = excluded.correctIndex,
            explanation = excluded.explanation, diagramUrl = excluded.diagramUrl, active = excluded.active, updatedAt = excluded.updatedAt`,
    args: [
      `bb${randomUUID().replace(/-/g, "").slice(0, 23)}`,
      q.ref,
      q.bot,
      q.chapter,
      q.source,
      q.topic?.trim() || null,
      q.question.trim(),
      JSON.stringify(q.choices.map((c) => String(c).trim())),
      LETTERS.indexOf(q.answer),
      q.explanation.trim(),
      q.diagramUrl,
      q.active,
      now,
      now,
    ],
  }));
  // Questions taken out of the file stop being handed out.
  statements.push({
    sql: `UPDATE BotBankQuestion SET active = 0, updatedAt = ? WHERE ref LIKE ? AND ref NOT IN (${qs.map(() => "?").join(",")})`,
    args: [now, `${prefix}%`, ...qs.map((q) => q.ref)],
  });
  await db.batch(statements, "write");
  console.log(`Imported ${file}`);
}
