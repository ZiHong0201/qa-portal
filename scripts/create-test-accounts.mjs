// Makes five preview student accounts, Form 1 to Form 5, under one parent,
// for teachers to log in as and see their question sets the way a student
// does.
//
// - Each student is enrolled in every subject, so any teacher's sets show.
// - No centre: they stay off every centre's scoreboard, gift catalogue and
//   class list (only admins see unassigned students).
// - One shared password, marked as the holder's own (mustChangePassword off,
//   verifiedAt set), so the first teacher to log in is not made to change it
//   and lock the others out.
// - The emails are @exercise-portal.app addresses nobody reads; nothing is
//   emailed.
//
// The password is written to test-accounts.local.txt (git-ignored) and
// printed. Refuses to run if any of the emails already exists.
//
// Usage:
//   node scripts/create-test-accounts.mjs --dry-run
//   node scripts/create-test-accounts.mjs
import "dotenv/config";
import fs from "fs";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { createClient } from "@libsql/client";

const DRY_RUN = process.argv.includes("--dry-run");

const PARENT = { name: "Test Parent", email: "parent.test@exercise-portal.app" };
const STUDENTS = [1, 2, 3, 4, 5].map((n) => ({
  name: `Test Student Form ${n}`,
  email: `form${n}.test@exercise-portal.app`,
  grade: `Form ${n}`,
}));

const db = createClient({
  url: process.env.TURSO_DATABASE_URL.replace(/^libsql:\/\//, "https://"),
  authToken: process.env.TURSO_AUTH_TOKEN,
});
const id = () => crypto.randomUUID();
const now = () => new Date().toISOString().replace("Z", "+00:00");

const emails = [PARENT.email, ...STUDENTS.map((s) => s.email)];
const taken = await db.execute({
  sql: `SELECT email FROM User WHERE email IN (${emails.map(() => "?").join(",")})`,
  args: emails,
});
if (taken.rows.length) {
  console.error("Already exists:", taken.rows.map((r) => r.email).join(", "));
  process.exit(1);
}

const grades = new Set((await db.execute("SELECT name FROM Grade")).rows.map((r) => r.name));
for (const s of STUDENTS) {
  if (!grades.has(s.grade)) throw new Error(`No grade "${s.grade}" in master data`);
}
const subjects = (await db.execute("SELECT name FROM Subject ORDER BY name")).rows.map((r) => r.name);

// Readable but not guessable: "Preview-" and 8 random letters/digits.
const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
const password = "Preview-" + Array.from({ length: 8 }, () => alphabet[crypto.randomInt(alphabet.length)]).join("");
const passwordHash = await bcrypt.hash(password, 10);

const parentId = id();
const stmts = [
  {
    sql: `INSERT INTO User (id, name, email, passwordHash, role, createdAt, mustChangePassword, verifiedAt)
          VALUES (?, ?, ?, ?, 'PARENT', ?, 0, ?)`,
    args: [parentId, PARENT.name, PARENT.email, passwordHash, now(), now()],
  },
];
for (const s of STUDENTS) {
  const studentId = id();
  stmts.push({
    sql: `INSERT INTO User (id, name, email, passwordHash, role, grade, createdAt, mustChangePassword, verifiedAt)
          VALUES (?, ?, ?, ?, 'STUDENT', ?, ?, 0, ?)`,
    args: [studentId, s.name, s.email, passwordHash, s.grade, now(), now()],
  });
  for (const subject of subjects) {
    stmts.push({
      sql: `INSERT INTO StudentSubject (id, studentId, subject, createdAt) VALUES (?, ?, ?, ?)`,
      args: [id(), studentId, subject, now()],
    });
  }
  stmts.push({
    sql: `INSERT INTO ParentChild (id, parentId, studentId, createdAt) VALUES (?, ?, ?, ?)`,
    args: [id(), parentId, studentId, now()],
  });
}

console.log(`${DRY_RUN ? "Would make" : "Making"}: parent ${PARENT.email}; students ${STUDENTS.map((s) => s.email).join(", ")}`);
console.log(`Subjects for each: ${subjects.join(", ")}`);
if (DRY_RUN) process.exit(0);

await db.batch(stmts, "write");

const lines = [
  "Preview accounts for teachers (made " + new Date().toISOString().slice(0, 10) + ")",
  "Password for all six: " + password,
  "",
  `Parent   ${PARENT.email}`,
  ...STUDENTS.map((s) => `${s.grade}   ${s.email}`),
  "",
];
fs.writeFileSync("test-accounts.local.txt", lines.join("\n"));
console.log("Done. Details in test-accounts.local.txt");
