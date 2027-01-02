// Writes the migration that adds the Form 1, 2 and 3 Science sets in sets.mjs.
// The live build applies it, so no one needs the database's password. The ids
// are fixed and every row is INSERT OR IGNORE, so applying it twice adds
// nothing twice. The sets go in unreleased.
//
//   node scripts/science-f1-f3-jan2027/make-migration.mjs          writes the file
//   node scripts/science-f1-f3-jan2027/make-migration.mjs --list   only lists the sets
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { SETS } from "./sets.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const FOLDER = "science-f1-f3-jan2027";
const OUT = path.join(root, "prisma", "migrations", "20270102120000_science_f1_f3_jan2027", "migration.sql");
const START = Date.UTC(2027, 0, 2, 8, 0, 0);
const text = (s) => (s === null ? "NULL" : `'${s.replaceAll("'", "''")}'`);
const time = (ms) => text(new Date(ms).toISOString().replace("Z", "+00:00"));
const picture = (name) => {
  if (!name) return "NULL";
  if (!fs.existsSync(path.join(root, "public", "questions", FOLDER, name))) throw new Error(`${name} is missing.`);
  return text(`/questions/${FOLDER}/${name}`);
};
const owner = `(SELECT "id" FROM "User" WHERE "role" = 'ADMIN' ORDER BY "createdAt" LIMIT 1)`;
const sql = [
  "-- Form 1, 2 and 3 Science: 16 unreleased sets of objective questions.",
  "-- Made by scripts/science-f1-f3-jan2027/make-migration.mjs.",
  "-- Adds rows only, and none on a database that has no admin yet.",
];
SETS.forEach((set, s) => {
  const id = `scijan27-${set.key}`;
  const at = START + s * 60_000;
  sql.push(
    `INSERT OR IGNORE INTO "QuestionSet" ("id", "title", "description", "subject", "isActive", "isReleased", "position", "paper", "createdAt", "updatedAt", "createdById", "bilingual") SELECT ${text(id)}, ${text(set.title)}, ${text(set.description)}, 'Science', 1, 0, COALESCE((SELECT MIN("position") FROM "QuestionSet" WHERE "subject" = 'Science' AND "id" NOT LIKE 'scijan27-%'), 0) - ${SETS.length - s}, 'P1', ${time(at)}, ${time(at)}, "id", 0 FROM "User" WHERE "id" = ${owner};`,
    `INSERT OR IGNORE INTO "QuestionSetGrade" ("id", "questionSetId", "grade", "createdAt") SELECT ${text(`${id}-f${set.form}`)}, "id", 'Form ${set.form}', ${time(at)} FROM "QuestionSet" WHERE "id" = ${text(id)};`
  );
  set.questions.forEach((q, n) => {
    const qid = `${id}-q${String(n + 1).padStart(2, "0")}`;
    const when = time(at + n * 1000);
    sql.push(
      `INSERT OR IGNORE INTO "Question" ("id", "body", "explanation", "diagramUrl", "type", "points", "isActive", "createdAt", "updatedAt", "questionSetId", "createdById") SELECT ${text(qid)}, ${text(q.body)}, ${text(q.explanation)}, ${picture(q.pic)}, 'MULTIPLE_CHOICE', 1, 1, ${when}, ${when}, "id", "createdById" FROM "QuestionSet" WHERE "id" = ${text(id)};`,
      ...q.options.map((o, i) => `INSERT OR IGNORE INTO "Choice" ("id", "text", "isCorrect", "order", "questionId") SELECT ${text(`${qid}-${"abcd"[i]}`)}, ${text(o)}, ${i === q.answer ? 1 : 0}, ${i}, "id" FROM "Question" WHERE "id" = ${text(qid)};`)
    );
  });
  console.log(`${set.title}: ${set.questions.length} questions, answers ${set.questions.map((q) => q.letter).join("")}`);
});
console.log(`${SETS.length} sets, ${SETS.reduce((n, s) => n + s.questions.length, 0)} questions.`);
if (!process.argv.includes("--list")) {
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, sql.join("\n") + "\n");
  console.log(`Wrote ${path.relative(root, OUT)}`);
}
