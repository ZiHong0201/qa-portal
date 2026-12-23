// Adds SPM-style practice sets written for the portal (not past-year
// questions): 100 questions a chapter in scripts/practice-bank/<subject>/
// form<N>-ch<NN>.json, split into five sets of 20 so each set covers the
// whole chapter in subtopic order.
//
// Each chapter was written in a Claude Code session and its key checked
// blind (scripts/practice-bank/blind.mjs). Questions are text only: no
// diagrams. Form 4 chapters are shown to Form 4 and Form 5 (SPM covers both);
// Form 5 chapters to Form 5. The sets go in unreleased, tagged Paper 1, at the
// top of the subject's list in chapter order; a teacher releases them.
//
// Usage:
//   node scripts/import-practice-sets.mjs chemistry --dry-run
//   node scripts/import-practice-sets.mjs chemistry
import "dotenv/config";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";
import { createClient } from "@libsql/client";

const folder = process.argv[2];
const DRY_RUN = process.argv.includes("--dry-run");
if (!folder || folder.startsWith("--")) throw new Error("Usage: node scripts/import-practice-sets.mjs <subject folder> [--dry-run]");

const POINTS = 1; // every objective (MCQ) question is worth 1 mark
const SETS_PER_CHAPTER = 5;
const here = path.dirname(fileURLToPath(import.meta.url));
const DIR = path.join(here, "practice-bank", folder);

// ---- load and check -------------------------------------------------------

const chapters = fs
  .readdirSync(DIR)
  .filter((f) => /^form\d-ch\d\d\.json$/.test(f))
  .sort()
  .map((f) => JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8")));
if (!chapters.length) throw new Error(`No chapter files in ${DIR}.`);
const subject = chapters[0].subject;

const subNumber = (s) => s.match(/^(\d+)\.(\d+)/)?.slice(1).map(Number) ?? [999, 999];
const bySubtopic = (a, b) => {
  const [x, y] = [subNumber(a.subtopic), subNumber(b.subtopic)];
  return x[0] - y[0] || x[1] - y[1] || a.n - b.n;
};

const sets = [];
for (const ch of chapters) {
  if (ch.subject !== subject) throw new Error(`${ch.chapterName} is ${ch.subject}, not ${subject}.`);
  if (ch.questions.length !== SETS_PER_CHAPTER * 20) throw new Error(`${ch.chapterName} has ${ch.questions.length} questions.`);
  for (const [i, q] of ch.questions.entries()) {
    const where = `Form ${ch.form} Ch${ch.chapter} Q${i + 1}`;
    if (!q.body?.trim() || !q.explanation?.trim()) throw new Error(`${where} has no body or explanation.`);
    if (q.options.length !== 4 || new Set(q.options).size !== 4) throw new Error(`${where} needs four different options.`);
    if (!["A", "B", "C", "D"].includes(q.answer)) throw new Error(`${where} answer ${q.answer} is not A-D.`);
  }
  // Deal the chapter into five sets so each one covers every subtopic.
  const ordered = ch.questions.map((q, n) => ({ ...q, n })).sort(bySubtopic);
  for (let k = 0; k < SETS_PER_CHAPTER; k++) {
    const qs = ordered.filter((_, i) => i % SETS_PER_CHAPTER === k).sort(bySubtopic);
    const subs = [...new Set(qs.map((q) => q.subtopic))];
    sets.push({
      title: `${subject} Form ${ch.form} — Chapter ${ch.chapter}: ${ch.chapterName}, Practice Set ${k + 1}`,
      description:
        `20 SPM-style Paper 1 practice questions on Chapter ${ch.chapter}: ${ch.chapterName}, ` +
        `written for the portal (not past-year questions), covering ${subs.join(", ")}.`,
      grades: ch.form === 4 ? ["Form 4", "Form 5"] : ["Form 5"],
      questions: qs,
    });
  }
}

for (const s of sets) console.log(`  ${s.grades.join(", ")}  ${s.title}`);
console.log(`\n${sets.length} sets, ${sets.reduce((n, s) => n + s.questions.length, 0)} questions.`);
if (DRY_RUN) process.exit(0);

// ---- import ---------------------------------------------------------------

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

const writes = [];
const created = [];
let clock = Date.now();
// Above every set already in the subject, first set on top.
const top = await db.execute({ sql: "SELECT MIN(position) AS p FROM QuestionSet WHERE subject = ?", args: [subject] });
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
      args: [setId, set.title, set.description, subject, first + k, iso(base), iso(base), createdById],
    },
    ...set.grades.map((grade) => ({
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
            VALUES (?, ?, ?, NULL, 'MULTIPLE_CHOICE', ?, 1, ?, ?, ?, ?)`,
      args: [qid, q.body, q.explanation, POINTS, at, at, setId, createdById],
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
await db.batch(writes, "write");

for (const c of created) console.log(`imported ${c.setId}  pos ${c.position}  ${c.set.title} (${c.set.questions.length})`);
