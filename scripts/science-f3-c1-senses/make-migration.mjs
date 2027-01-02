// Writes the migration that adds the Form 3 Science skin, tongue and nose sets
// in sets.mjs. The live build applies it. The ids are fixed and every row is
// INSERT OR IGNORE, so applying it twice adds nothing twice. The sets go in
// unreleased, after the Eye and Ear sets of the same chapter.
//
//   node scripts/science-f3-c1-senses/make-migration.mjs          writes the file
//   node scripts/science-f3-c1-senses/make-migration.mjs --list   only lists the sets
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { OBJECTIVE, STRUCTURED } from "./sets.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const FOLDER = "science-f3-c1-senses";
const OUT = path.join(root, "prisma", "migrations", "20270102160000_science_f3_c1_senses", "migration.sql");
const START = Date.UTC(2027, 0, 2, 10, 0, 0);
const text = (s) => (s === null ? "NULL" : `'${s.replaceAll("'", "''")}'`);
const time = (ms) => text(new Date(ms).toISOString().replace("Z", "+00:00"));
const picture = (name) => {
  if (!name) return "NULL";
  if (!fs.existsSync(path.join(root, "public", "questions", FOLDER, name))) throw new Error(`${name} is missing.`);
  return text(`/questions/${FOLDER}/${name}`);
};
const sql = [
  "-- Form 3 Science, Chapter 1: the skin, the tongue and the nose. Six unreleased sets.",
  "-- Made by scripts/science-f3-c1-senses/make-migration.mjs.",
  "-- Adds rows only, and none on a database that has no admin yet.",
];
const SETS = [...OBJECTIVE, ...STRUCTURED];
SETS.forEach((set, s) => {
  const at = START + s * 60_000, id = text(set.id);
  const from = `FROM "QuestionSet" WHERE "id" = ${id}`;
  // Position: after every Chapter 1 set already there. Two sets with one position list newest first.
  sql.push(
    `INSERT OR IGNORE INTO "QuestionSet" ("id", "title", "description", "subject", "isActive", "isReleased", "position", "paper", "createdAt", "updatedAt", "createdById", "bilingual") SELECT ${id}, ${text(set.title)}, ${text(set.description)}, 'Science', 1, 0, COALESCE((SELECT MAX("position") FROM "QuestionSet" WHERE "subject" = 'Science' AND "title" LIKE 'Science Form 3 — Chapter 1:%'), 0) + 1, ${text(set.paper)}, ${time(at)}, ${time(at)}, "id", 0 FROM "User" WHERE "id" = (SELECT "id" FROM "User" WHERE "role" = 'ADMIN' ORDER BY "createdAt" LIMIT 1);`,
    `INSERT OR IGNORE INTO "QuestionSetGrade" ("id", "questionSetId", "grade", "createdAt") SELECT ${text(`${set.id}-f3`)}, "id", 'Form 3', ${time(at)} ${from};`
  );
  let tick = at;
  set.questions.forEach((q, n) => {
    const qid = `${set.id}-q${String(n + 1).padStart(2, "0")}`;
    if (q.parts) {
      tick += 1;
      sql.push(`INSERT OR IGNORE INTO "QuestionStem" ("id", "body", "diagramUrl", "createdAt", "updatedAt", "questionSetId") SELECT ${text(qid)}, ${text(q.stem)}, ${picture(q.pic)}, ${time(tick)}, ${time(tick)}, "id" ${from};`);
      q.parts.forEach((p, k) => {
        tick += 1;
        sql.push(`INSERT OR IGNORE INTO "Question" ("id", "body", "explanation", "diagramUrl", "type", "answerMode", "points", "isActive", "createdAt", "updatedAt", "questionSetId", "createdById", "stemId", "partLabel") SELECT ${text(`${qid}-p${k + 1}`)}, ${text(p.body)}, ${text(p.scheme)}, NULL, 'FREE_RESPONSE', 'TEXT', ${p.marks}, 1, ${time(tick)}, ${time(tick)}, "id", "createdById", ${text(qid)}, ${text(p.label)} ${from};`);
      });
      return;
    }
    tick += 1;
    sql.push(
      `INSERT OR IGNORE INTO "Question" ("id", "body", "explanation", "diagramUrl", "type", "points", "isActive", "createdAt", "updatedAt", "questionSetId", "createdById") SELECT ${text(qid)}, ${text(q.body)}, ${text(q.explanation)}, ${picture(q.pic)}, 'MULTIPLE_CHOICE', 1, 1, ${time(tick)}, ${time(tick)}, "id", "createdById" ${from};`,
      ...q.options.map((o, i) => `INSERT OR IGNORE INTO "Choice" ("id", "text", "isCorrect", "order", "questionId") SELECT ${text(`${qid}-${"abcd"[i]}`)}, ${text(o)}, ${i === q.answer ? 1 : 0}, ${i}, "id" FROM "Question" WHERE "id" = ${text(qid)};`)
    );
  });
  console.log(`${set.title}: ${set.questions.length} questions, ${set.questions[0].parts ? `${set.questions.flatMap((q) => q.parts).length} parts, ${set.questions.flatMap((q) => q.parts).reduce((t, p) => t + p.marks, 0)} marks` : set.questions.map((q) => q.letter).join("")}`);
});
if (!process.argv.includes("--list")) {
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, sql.join("\n") + "\n");
  console.log(`Wrote ${path.relative(root, OUT)}`);
}
