// Adds one Form 4 Physics Chapter 1 (Measurement) structured question, SPM
// Paper 2 Section A style, to try out structured questions with real content.
//
// The question is Question 1 of the F4 Physics Paper 2 practice paper
// (Tuition/PHYSICS F4/Form 4 Paper 2/F4 Physics Paper 2 - Practice Paper.docx),
// and each part's marking scheme comes from its Marking Scheme.docx. Part (b)
// asks the student to tick vector quantities in Table 1; on the portal they
// write the names instead.
//
// It goes in a set of its own, unreleased, tagged Paper 2 Bahagian A, for
// Form 4 and Form 5, at the top of the Physics list. A teacher releases it
// from the set's page. The parts are stored the way src/lib/actions/structured.ts
// stores them: a QuestionStem, then FREE_RESPONSE questions with stemId set and
// createdAt one millisecond apart.
//
// Usage:
//   node scripts/import-physics-f4-c1-structured.mjs --dry-run
//   node scripts/import-physics-f4-c1-structured.mjs
import "dotenv/config";
import crypto from "crypto";
import { createClient } from "@libsql/client";

const DRY_RUN = process.argv.includes("--dry-run");
const SUBJECT = "Physics";

const SET = {
  title: "Physics Form 4 — Chapter 1: Measurement, Paper 2 Structured Question 1",
  description:
    "An SPM Paper 2 Section A structured question on Chapter 1: Measurement (1.1 Physical Quantities): vector quantities and unit conversion. 4 marks.",
  grades: ["Form 4", "Form 5"],
  paper: "P2A",
};

const STEM = "Physical quantities can be classified as scalar quantities or vector quantities.";

const PARTS = [
  {
    label: "(a)",
    body: "What is meant by a vector quantity?",
    marks: 1,
    scheme: "A physical quantity that has both magnitude and direction.",
  },
  {
    label: "(b)",
    body: [
      "Table 1 shows six physical quantities. Which of them are vector quantities? Write their names.",
      "",
      "Physical quantity | Tick (✓)",
      "Distance | ",
      "Displacement | ",
      "Speed | ",
      "Velocity | ",
      "Mass | ",
      "Acceleration | ",
    ].join("\n"),
    marks: 1,
    scheme: "Displacement, velocity and acceleration.\nAll three correct and no extra: 1 mark",
  },
  {
    label: "(c)",
    body: "The speed limit on a road is 72 km h⁻¹. Convert this speed into m s⁻¹.",
    marks: 2,
    scheme: "M1: Correct conversion, v = 72 × 1000 ÷ 3600\nM2: 20 m s⁻¹",
  },
];

console.log(`${SET.title}\n  ${SET.grades.join(", ")} · ${SET.paper} · unreleased\n  Stem: ${STEM}`);
for (const p of PARTS) console.log(`  ${p.label} [${p.marks}] ${p.body.split("\n")[0]}`);
console.log(`  Total ${PARTS.reduce((t, p) => t + p.marks, 0)} marks`);
if (DRY_RUN) process.exit(0);

const db = createClient({
  url: process.env.TURSO_DATABASE_URL.replace(/^libsql:\/\//, "https://"),
  authToken: process.env.TURSO_AUTH_TOKEN,
});
console.log(`\nDatabase: ${process.env.TURSO_DATABASE_URL.startsWith("file:") ? process.env.TURSO_DATABASE_URL : "LIVE (Turso)"}`);

const dup = await db.execute({ sql: "SELECT id FROM QuestionSet WHERE title = ?", args: [SET.title] });
if (dup.rows.length) throw new Error(`A set called "${SET.title}" already exists - not importing twice.`);

const admin = await db.execute("SELECT id FROM User WHERE role = 'ADMIN' ORDER BY createdAt LIMIT 1");
const createdById = admin.rows[0].id;
const top = await db.execute({ sql: "SELECT MIN(position) AS p FROM QuestionSet WHERE subject = ?", args: [SUBJECT] });
const position = (top.rows[0].p ?? 1) - 1;

const id = () => crypto.randomUUID();
// Prisma's own text form for DateTime columns.
const iso = (ms) => new Date(ms).toISOString().replace("Z", "+00:00");
const now = Date.now();
const setId = id();
const stemId = id();

await db.batch(
  [
    {
      sql: `INSERT INTO QuestionSet (id, title, description, subject, isActive, isReleased, position, paper, createdAt, updatedAt, createdById, bilingual)
            VALUES (?, ?, ?, ?, 1, 0, ?, ?, ?, ?, ?, 0)`,
      args: [setId, SET.title, SET.description, SUBJECT, position, SET.paper, iso(now), iso(now), createdById],
    },
    ...SET.grades.map((grade) => ({
      sql: "INSERT INTO QuestionSetGrade (id, questionSetId, grade, createdAt) VALUES (?, ?, ?, ?)",
      args: [id(), setId, grade, iso(now)],
    })),
    {
      sql: "INSERT INTO QuestionStem (id, body, diagramUrl, createdAt, updatedAt, questionSetId) VALUES (?, ?, NULL, ?, ?, ?)",
      args: [stemId, STEM, iso(now), iso(now), setId],
    },
    ...PARTS.map((p, i) => ({
      sql: `INSERT INTO Question (id, body, explanation, diagramUrl, type, answerMode, points, isActive, createdAt, updatedAt, questionSetId, createdById, stemId, partLabel)
            VALUES (?, ?, ?, NULL, 'FREE_RESPONSE', 'TEXT', ?, 1, ?, ?, ?, ?, ?, ?)`,
      args: [id(), p.body, p.scheme, p.marks, iso(now + i + 1), iso(now + i + 1), setId, createdById, stemId, p.label],
    })),
  ],
  "write"
);

console.log(`imported set ${setId} (pos ${position}), stem ${stemId}, ${PARTS.length} parts`);
