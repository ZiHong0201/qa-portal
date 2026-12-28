// Writes the migration that adds the Form 5 Physics Chapter 1 Paper 2 sets in
// questions.mjs. The live build applies it, so no one needs the database's
// password. The ids are fixed and every row is INSERT OR IGNORE, so applying it
// twice adds nothing twice.
//
// The sets go in unreleased, at the top of the Physics list. A teacher releases
// them from the Sets page. Pictures: public/questions/physics-f5-c1-k2/.
//
//   node scripts/physics-f5-c1-k2/make-migration.mjs          writes the file
//   node scripts/physics-f5-c1-k2/make-migration.mjs --list   only lists the questions
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { SETS } from "./questions.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const FOLDER = "physics-f5-c1-k2";
const OUT = path.join(root, "prisma", "migrations", "20261229100000_physics_f5_c1_k2", "migration.sql");
const START = Date.UTC(2026, 11, 29, 2, 0, 0);

const text = (s) => (s === null ? "NULL" : `'${s.replaceAll("'", "''")}'`);
const time = (ms) => text(new Date(ms).toISOString().replace("Z", "+00:00"));
const picture = (name) => {
  if (!name) return "NULL";
  if (!fs.existsSync(path.join(root, "public", "questions", FOLDER, name))) throw new Error(`${name} is missing.`);
  return text(`/questions/${FOLDER}/${name}`);
};

const sql = [
  "-- Form 5 Physics, Chapter 1: Force and Motion II, Paper 2 questions, in four",
  "-- unreleased sets. Made by scripts/physics-f5-c1-k2/make-migration.mjs.",
  "-- Adds rows only, and none on a database that has no admin yet.",
];
const owner = `(SELECT "id" FROM "User" WHERE "role" = 'ADMIN' ORDER BY "createdAt" LIMIT 1)`;
const totals = { questions: 0, parts: 0, marks: 0, photos: 0 };

SETS.forEach((set, s) => {
  const setId = `f5c1k2-${set.key}`;
  const setTime = time(START + s * 60_000);
  sql.push(
    `INSERT OR IGNORE INTO "QuestionSet" ("id", "title", "description", "subject", "isActive", "isReleased", "position", "paper", "createdAt", "updatedAt", "createdById", "bilingual") SELECT ${text(setId)}, ${text(set.title)}, ${text(set.description)}, 'Physics', 1, 0, COALESCE((SELECT MIN("position") FROM "QuestionSet" WHERE "subject" = 'Physics' AND "id" NOT LIKE 'f5c1k2-%'), 0) - ${SETS.length - s}, ${text(set.paper)}, ${setTime}, ${setTime}, "id", 0 FROM "User" WHERE "id" = ${owner};`,
    `INSERT OR IGNORE INTO "QuestionSetGrade" ("id", "questionSetId", "grade", "createdAt") SELECT ${text(`${setId}-f5`)}, "id", 'Form 5', ${setTime} FROM "QuestionSet" WHERE "id" = ${text(setId)};`
  );
  console.log(`\n${set.title}`);
  set.questions.forEach((question, n) => {
    const stemId = `${setId}-q${n + 1}`;
    const at = START + s * 60_000 + n * 1000;
    sql.push(
      `INSERT OR IGNORE INTO "QuestionStem" ("id", "body", "diagramUrl", "createdAt", "updatedAt", "questionSetId") SELECT ${text(stemId)}, ${text(`${question.source} (2026 trial)\n\n${question.intro}`)}, ${picture(question.picture)}, ${time(at)}, ${time(at)}, "id" FROM "QuestionSet" WHERE "id" = ${text(setId)};`
    );
    const marks = question.parts.reduce((sum, p) => sum + p.marks, 0);
    const photos = question.parts.filter((p) => p.photo);
    console.log(`  ${question.source}: ${question.parts.length} parts, ${marks} marks, photo: ${photos.map((p) => p.label).join(" ") || "none"}`);
    totals.questions++;
    totals.parts += question.parts.length;
    totals.marks += marks;
    totals.photos += photos.length;
    question.parts.forEach((part, i) => {
      if (part.scheme.length > 2000 || part.body.length > 5000) throw new Error(`${question.source} ${part.label} is too long to edit in the portal.`);
      const when = time(at + i + 1);
      sql.push(
        `INSERT OR IGNORE INTO "Question" ("id", "body", "explanation", "diagramUrl", "type", "answerMode", "points", "isActive", "createdAt", "updatedAt", "questionSetId", "createdById", "stemId", "partLabel") SELECT ${text(`${stemId}-p${i + 1}`)}, ${text(part.body)}, ${text(part.scheme)}, ${picture(part.picture)}, 'FREE_RESPONSE', ${text(part.photo ? "PHOTO" : "TEXT")}, ${part.marks}, 1, ${when}, ${when}, "id", "createdById", ${text(stemId)}, ${text(part.label)} FROM "QuestionSet" WHERE "id" = ${text(setId)};`
      );
    });
  });
});
console.log(`\n${SETS.length} sets, ${totals.questions} questions, ${totals.parts} parts, ${totals.marks} marks, ${totals.photos} parts answered with a photo.`);

if (!process.argv.includes("--list")) {
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, sql.join("\n") + "\n");
  console.log(`Wrote ${path.relative(root, OUT)}`);
}
