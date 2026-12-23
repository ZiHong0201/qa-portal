// Adds Science sets of objective exam questions taken from the user's tuition
// papers, for chapters that had no Science exam set in the portal:
//   sci-f4.json  Form 4 Ch1-3, from the 2026 state SPM trial Paper 1 questions
//                (Tuition/SCIENCE F4/K1 Compilations), for Form 4 and Form 5.
//   sci-f5.json  Form 5 Ch1-3, from the same compilations, for Form 5.
//   sci-f3.json  Form 3 Ch2-3, from the UASA papers (Tuition/SCIENCE F3).
// Keys were checked question by question; broken or doubtful questions were
// left out. Pictures (diagrams, and picture options drawn as one picture
// labelled A-D) are in assets/questions/science-trial/.
//
// The sets go in unreleased, tagged Paper 1, at the top of the Science list.
// A teacher releases them from the set's page. Refuses a title that exists.
//
// Pictures are uploaded to Vercel Blob (needs BLOB_READ_WRITE_TOKEN). For a
// scratch database, pass --local-pictures.
//
// Usage:
//   node scripts/import-science-trial.mjs <sci-f4|sci-f5|sci-f3>... --dry-run
//   node scripts/import-science-trial.mjs <sci-f4|sci-f5|sci-f3>...
import "dotenv/config";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";
import { createClient } from "@libsql/client";
import { put, del } from "@vercel/blob";

const DRY_RUN = process.argv.includes("--dry-run");
const LOCAL_PICTURES = process.argv.includes("--local-pictures");
const KEYS = process.argv.slice(2).filter((a) => !a.startsWith("--"));
if (KEYS.length === 0) throw new Error("Name the data files to import, e.g. sci-f4 sci-f5 sci-f3.");

const SUBJECT = "Science";
const POINTS = 1; // every objective (MCQ) question is worth 1 mark
const here = path.dirname(fileURLToPath(import.meta.url));
const FOLDER = "science-trial";
const PICTURE_DIR = path.join(here, "..", "assets", "questions", FOLDER);
const LOCAL_DIR = path.join(here, "..", "public", "questions", FOLDER);
const gradesOf = (set) => set.grades;

// ---- load and check -------------------------------------------------------

const sets = KEYS.flatMap((k) => JSON.parse(fs.readFileSync(path.join(here, FOLDER, `${k}.json`), "utf8")).sets);
for (const set of sets) {
  if (set.questions.length < 5) throw new Error(`${set.title} has only ${set.questions.length} questions.`);
  if (!set.grades?.length) throw new Error(`${set.title} has no grades.`);
  if (!set.title.startsWith("Science Form ")) throw new Error(`${set.title} is not a Science set title.`);
  for (const q of set.questions) {
    const where = `${set.title} (${q.source})`;
    if (!q.body?.trim()) throw new Error(`${where} has no body.`);
    if (q.options.length !== 4 || new Set(q.options).size !== 4) throw new Error(`${where} needs four different options.`);
    if (!"ABCD".includes(q.answer) || q.answer.length !== 1) throw new Error(`${where} answer ${q.answer} is not A-D.`);
    if (q.diagram && !fs.existsSync(path.join(PICTURE_DIR, q.diagram))) throw new Error(`${where}: ${q.diagram} is missing.`);
  }
}
const sources = sets.flatMap((s) => s.questions.map((q) => q.source));
if (new Set(sources).size !== sources.length) throw new Error("A question is in two sets.");

for (const set of sets) {
  const pics = set.questions.filter((q) => q.diagram).length;
  console.log(`  ${gradesOf(set).join(", ")}  ${set.title}: ${set.questions.length} questions, ${pics} with a picture`);
}
console.log(`\n${sets.length} sets, ${sources.length} questions.`);
if (DRY_RUN) process.exit(0);

// ---- import ---------------------------------------------------------------

if (!LOCAL_PICTURES && !process.env.BLOB_READ_WRITE_TOKEN) {
  throw new Error("BLOB_READ_WRITE_TOKEN is not set, so the pictures cannot be uploaded.");
}

const db = createClient({
  url: process.env.TURSO_DATABASE_URL.replace(/^libsql:\/\//, "https://"),
  authToken: process.env.TURSO_AUTH_TOKEN,
});
console.log(`\nDatabase: ${process.env.TURSO_DATABASE_URL.startsWith("file:") ? process.env.TURSO_DATABASE_URL : "LIVE (Turso)"}`);

const id = () => crypto.randomUUID();
// Prisma's own text form for DateTime columns.
const iso = (ms) => new Date(ms).toISOString().replace("Z", "+00:00");

for (const set of sets) {
  const dup = await db.execute({ sql: "SELECT id FROM QuestionSet WHERE title = ?", args: [set.title] });
  if (dup.rows.length) throw new Error(`A set called "${set.title}" already exists - not importing twice.`);
}

const admin = await db.execute("SELECT id FROM User WHERE role = 'ADMIN' ORDER BY createdAt LIMIT 1");
const createdById = admin.rows[0].id;

const urls = new Map();
const pictures = [...new Set(sets.flatMap((s) => s.questions.map((q) => q.diagram).filter(Boolean)))];
if (LOCAL_PICTURES) {
  fs.mkdirSync(LOCAL_DIR, { recursive: true });
  for (const p of pictures) {
    fs.copyFileSync(path.join(PICTURE_DIR, p), path.join(LOCAL_DIR, p));
    urls.set(p, `/questions/${FOLDER}/${p}`);
  }
  console.log(`copied ${pictures.length} pictures to public/questions/${FOLDER}/`);
} else {
  // A few at a time: 500 one-by-one uploads are slow, 500 at once can be refused.
  for (let i = 0; i < pictures.length; i += 8) {
    await Promise.all(
      pictures.slice(i, i + 8).map(async (p) => {
        const blob = await put(`questions/${crypto.randomUUID()}.png`, fs.readFileSync(path.join(PICTURE_DIR, p)), {
          access: "public",
          contentType: "image/png",
        });
        urls.set(p, blob.url);
      })
    );
    console.log(`uploaded ${Math.min(i + 8, pictures.length)}/${pictures.length} pictures`);
  }
}

const writes = [];
const created = [];
let clock = Date.now();

// Above every set already in the subject, first set on top.
const top = await db.execute({ sql: "SELECT MIN(position) AS p FROM QuestionSet WHERE subject = ?", args: [SUBJECT] });
const first = (top.rows[0].p ?? 1) - sets.length;
for (const [k, set] of sets.entries()) {
  const setId = id();
  const base = clock;
  clock += 1000;
  created.push({ setId, set, position: first + k });
  writes.push(
    {
      sql: `INSERT INTO QuestionSet (id, title, description, subject, isActive, isReleased, position, paper, createdAt, updatedAt, createdById, bilingual)
            VALUES (?, ?, ?, ?, 1, 0, ?, 'P1', ?, ?, ?, 0)`,
      args: [setId, set.title, set.description ?? null, SUBJECT, first + k, iso(base), iso(base), createdById],
    },
    ...gradesOf(set).map((grade) => ({
      sql: `INSERT INTO QuestionSetGrade (id, questionSetId, grade, createdAt) VALUES (?, ?, ?, ?)`,
      args: [id(), setId, grade, iso(base)],
    }))
  );
  for (const [i, q] of set.questions.entries()) {
    const qid = id();
    // One millisecond apart: students see questions in createdAt order.
    const at = iso(base + 1 + i);
    writes.push({
      sql: `INSERT INTO Question (id, body, explanation, diagramUrl, type, points, isActive, createdAt, updatedAt, questionSetId, createdById)
            VALUES (?, ?, ?, ?, 'MULTIPLE_CHOICE', ?, 1, ?, ?, ?, ?)`,
      args: [qid, q.body, q.explanation ?? null, q.diagram ? urls.get(q.diagram) : null, POINTS, at, at, setId, createdById],
    });
    for (const [j, text] of q.options.entries()) {
      writes.push({
        sql: `INSERT INTO Choice (id, text, isCorrect, "order", questionId) VALUES (?, ?, ?, ?, ?)`,
        args: [id(), text, "ABCD"[j] === q.answer ? 1 : 0, j, qid],
      });
    }
  }
}

// All or nothing, so a failure part-way cannot leave half a set.
try {
  await db.batch(writes, "write");
} catch (e) {
  if (!LOCAL_PICTURES) await Promise.all([...urls.values()].map((u) => del(u).catch(() => {})));
  throw e;
}

for (const c of created) {
  console.log(`imported ${c.setId}  pos ${c.position}  ${c.set.title} (${c.set.questions.length})`);
}
