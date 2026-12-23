// Adds Physics sets of SPM Paper 1 past-year questions, five sets of 20 per
// chapter (100 questions a chapter):
//   --form 5 (default): Form 5 Chapters 1-7, 35 sets for Form 5.
//   --form 4: Form 4 Chapters 1-6, 30 sets for Form 4 and Form 5 (SPM covers
//     both, like the 2026 trial F4 chapter sets).
//
// The questions come from the retyped past-year papers in
// Tuition/PHYSICS F5/Past Year (AfterProcess/<paper>/_build/build.py), tagged
// by KSSM subtopic in Past Year/By Chapter/_build/tags. For each chapter the
// newest papers came first (2021 onwards: SPM, then the state trials). Every
// subtopic got a share in proportion to how often the recent papers ask it.
// Near-duplicates were dropped, and so was any question already in a Physics
// set (the 2026 trial chapter sets). Questions whose key had to be corrected
// were left out. Each set covers the whole chapter in subtopic order. The
// explanation is the paper's working line plus its source.
//
// Data: scripts/physics-f<form>-pastyear/form<form>.json, made by
// scripts/physics-f5-pastyear/extract.py and build-sets.py. Pictures (the
// diagrams, and picture options drawn as one picture labelled A-D):
// assets/questions/physics-f<form>-pastyear/.
//
// The sets go in unreleased, tagged Paper 1, at the top of the Physics list
// in chapter order. A teacher releases them from the set's page.
//
// Pictures are uploaded to Vercel Blob (needs BLOB_READ_WRITE_TOKEN). For a
// scratch database, pass --local-pictures: they are copied to
// public/questions/physics-f<form>-pastyear/ and nothing is uploaded.
//
// Usage:
//   node scripts/import-physics-f5-pastyear.mjs --dry-run [--form 4]
//   node scripts/import-physics-f5-pastyear.mjs [--form 4]
import "dotenv/config";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";
import { createClient } from "@libsql/client";
import { put, del } from "@vercel/blob";

const DRY_RUN = process.argv.includes("--dry-run");
const LOCAL_PICTURES = process.argv.includes("--local-pictures");
const formArg = process.argv.indexOf("--form");
const FORM = formArg === -1 ? "5" : process.argv[formArg + 1];
if (FORM !== "4" && FORM !== "5") throw new Error("--form must be 4 or 5.");

const SUBJECT = "Physics";
const POINTS = 1; // every objective (MCQ) question is worth 1 mark
const here = path.dirname(fileURLToPath(import.meta.url));
const FOLDER = `physics-f${FORM}-pastyear`;
const DATA = path.join(here, FOLDER, `form${FORM}.json`);
const PICTURE_DIR = path.join(here, "..", "assets", "questions", FOLDER);
const LOCAL_DIR = path.join(here, "..", "public", "questions", FOLDER);
// form5.json has one grade per set; later data lists them.
const gradesOf = (set) => set.grades ?? [set.grade];

// ---- load and check -------------------------------------------------------

const { sets } = JSON.parse(fs.readFileSync(DATA, "utf8"));
for (const set of sets) {
  if (set.questions.length !== 20) throw new Error(`${set.title} has ${set.questions.length} questions, not 20.`);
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
