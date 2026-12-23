// Adds the question sets from the teachers' shared Drive folder "各科目题库"
// (December 2026). These are question sets for practice, not past papers.
//
//   Mathematics (Ms May): Form 2, one set per subtopic, 1.1 to 3.1, 130 questions.
//     Bilingual, Malay first then English (see src/lib/bilingual.ts).
//   Geography (Ms Emily): Form 2 Bab 1-2 and Form 3 Bab 1-2, BM only.
//
// The questions were taken from the Word files, every answer checked by hand,
// and saved in scripts/drive-question-bank/*.json; the pictures (cropped as
// Word shows them, picture options labelled A-D) are in
// assets/questions/drive-geography/. Questions whose answer key needs the
// teacher first are listed under "held" in the JSON and are not imported.
//
// The sets go in unreleased; a teacher releases them from the set's page.
// They go to the top of their subject's list, in chapter order, the same way
// a set made in /admin/sets does.
//
// Pictures are uploaded to Vercel Blob (needs BLOB_READ_WRITE_TOKEN), so
// they show on the live site with no deploy. For a scratch database, pass
// --local-pictures: they are copied to public/questions/drive-geography/ and
// served by the local dev server instead, and nothing is uploaded.
//
// Usage:
//   node scripts/import-drive-question-bank.mjs --dry-run
//   TURSO_DATABASE_URL=file:... node scripts/import-drive-question-bank.mjs --local-pictures
//   node scripts/import-drive-question-bank.mjs
import "dotenv/config";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";
import { createClient } from "@libsql/client";
import { put, del } from "@vercel/blob";

const DRY_RUN = process.argv.includes("--dry-run");
const LOCAL_PICTURES = process.argv.includes("--local-pictures");
const POINTS = 1; // every objective (MCQ) question is worth 1 mark

const here = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(here, "drive-question-bank");
const PICTURE_DIR = path.join(here, "..", "assets", "questions", "drive-geography");
const LOCAL_DIR = path.join(here, "..", "public", "questions", "drive-geography");

const SUBJECTS = [
  { file: "mathematics.json", subject: "Mathematics", bilingual: true },
  { file: "geography.json", subject: "Geography", bilingual: false },
];

// ---- load and check -------------------------------------------------------
const groups = SUBJECTS.map((s) => ({ ...s, ...JSON.parse(fs.readFileSync(path.join(DATA_DIR, s.file), "utf8")) }));

for (const g of groups) {
  for (const set of g.sets) {
    if (!set.questions.length) throw new Error(`${set.title} has no questions.`);
    for (const q of set.questions) {
      const where = `${set.title} (source Q${q.source})`;
      if (!q.body?.trim()) throw new Error(`${where} has no body.`);
      if (q.options.length !== 4 || new Set(q.options).size !== 4) throw new Error(`${where} needs four different options.`);
      if (!"ABCD".includes(q.answer) || q.answer.length !== 1) throw new Error(`${where} answer ${q.answer} is not A-D.`);
      if (q.diagram && !fs.existsSync(path.join(PICTURE_DIR, q.diagram))) throw new Error(`${where}: ${q.diagram} is missing.`);
      if (g.bilingual) {
        // Malay line, English line: the first paragraph is a pair, or one
        // line that reads the same in both (pure algebra).
        if (q.body.split(/\n\s*\n/)[0].split("\n").length > 2) throw new Error(`${where} is not a BM/EN pair.`);
      }
    }
  }
}

for (const g of groups) {
  console.log(`\n${g.subject} (${g.bilingual ? "bilingual" : "BM only"})`);
  for (const set of g.sets) {
    const pics = set.questions.filter((q) => q.diagram).length;
    console.log(`  ${set.grade}  ${set.title}: ${set.questions.length} questions${pics ? `, ${pics} with a picture` : ""}`);
  }
  for (const h of g.held) console.log(`  held back: ${h.set} Q${h.question}: ${h.why}`);
}
const total = groups.reduce((n, g) => n + g.sets.reduce((m, s) => m + s.questions.length, 0), 0);
console.log(`\n${groups.reduce((n, g) => n + g.sets.length, 0)} sets, ${total} questions.`);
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

for (const g of groups) {
  for (const set of g.sets) {
    const dup = await db.execute({ sql: "SELECT id FROM QuestionSet WHERE title = ?", args: [set.title] });
    if (dup.rows.length) throw new Error(`A set called "${set.title}" already exists - not importing twice.`);
  }
}

const admin = await db.execute("SELECT id FROM User WHERE role = 'ADMIN' ORDER BY createdAt LIMIT 1");
const createdById = admin.rows[0].id;

// Each picture once.
const urls = new Map();
const pictures = [...new Set(groups.flatMap((g) => g.sets.flatMap((s) => s.questions.map((q) => q.diagram).filter(Boolean))))];
if (LOCAL_PICTURES) {
  fs.mkdirSync(LOCAL_DIR, { recursive: true });
  for (const p of pictures) {
    fs.copyFileSync(path.join(PICTURE_DIR, p), path.join(LOCAL_DIR, p));
    urls.set(p, `/questions/drive-geography/${p}`);
  }
  console.log(`copied ${pictures.length} pictures to public/questions/drive-geography/`);
} else {
  for (const p of pictures) {
    const blob = await put(`questions/${crypto.randomUUID()}.png`, fs.readFileSync(path.join(PICTURE_DIR, p)), {
      access: "public",
      contentType: "image/png",
    });
    urls.set(p, blob.url);
    console.log(`uploaded ${p} -> ${blob.url}`);
  }
}

const writes = [];
const created = [];
let clock = Date.now();
for (const g of groups) {
  // Above every set already in the subject, first set on top.
  const top = await db.execute({ sql: "SELECT MIN(position) AS p FROM QuestionSet WHERE subject = ?", args: [g.subject] });
  const first = (top.rows[0].p ?? 1) - g.sets.length;
  for (const [k, set] of g.sets.entries()) {
    const setId = id();
    const base = clock;
    clock += 1000;
    created.push({ setId, subject: g.subject, set, position: first + k });
    writes.push(
      {
        sql: `INSERT INTO QuestionSet (id, title, description, subject, isActive, isReleased, position, createdAt, updatedAt, createdById, bilingual)
              VALUES (?, ?, ?, ?, 1, 0, ?, ?, ?, ?, ?)`,
        args: [setId, set.title, set.description ?? null, g.subject, first + k, iso(base), iso(base), createdById, g.bilingual ? 1 : 0],
      },
      {
        sql: `INSERT INTO QuestionSetGrade (id, questionSetId, grade, createdAt) VALUES (?, ?, ?, ?)`,
        args: [id(), setId, set.grade, iso(base)],
      }
    );
    for (const [i, q] of set.questions.entries()) {
      const qid = id();
      // One millisecond apart: students see questions in createdAt order.
      const at = iso(base + 1 + i);
      writes.push({
        sql: `INSERT INTO Question (id, body, explanation, diagramUrl, type, points, isActive, createdAt, updatedAt, questionSetId, createdById)
              VALUES (?, ?, NULL, ?, 'MULTIPLE_CHOICE', ?, 1, ?, ?, ?, ?)`,
        args: [qid, q.body, q.diagram ? urls.get(q.diagram) : null, POINTS, at, at, setId, createdById],
      });
      for (const [j, text] of q.options.entries()) {
        writes.push({
          sql: `INSERT INTO Choice (id, text, isCorrect, "order", questionId) VALUES (?, ?, ?, ?, ?)`,
          args: [id(), text, "ABCD"[j] === q.answer ? 1 : 0, j, qid],
        });
      }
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
  console.log(`imported ${c.setId}  ${c.subject}  ${c.set.grade}  pos ${c.position}  ${c.set.title} (${c.set.questions.length})`);
}
