// Adds one Form 1 Science set of 30 objective questions on Chapter 1:
// Introduction to Science, 1.1 Science and Life up to 1.2's laboratory
// apparatus - the paper "F1SciC1 Objective - Questions.pdf" (Mr Tan's own),
// taken from its source, Tuition/SCIENCE F1/_build_F1C1_MCQ/content_c1.py,
// answers included.
//
// English only. Options laid out as a table are "Column: value | Column:
// value"; the portal draws them as tables (src/lib/table-text.ts). Roman
// numeral statements go in the body. Bold on paper is CAPITALS here.
// Pictures are made by scripts/draw-science-f1-c1-diagrams.py into
// public/questions/science-f1-c1/ (run it first); the three questions whose
// options are pictures get one picture labelled A-D and options "A".."D".
// They show on the live site once this is deployed.
// The set goes in unreleased; a teacher releases it from the set's page.
//
// Usage:
//   node scripts/import-science-f1-c1.mjs --dry-run
//   node scripts/import-science-f1-c1.mjs
import "dotenv/config";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";
import { createClient } from "@libsql/client";

const DRY_RUN = process.argv.includes("--dry-run");

const SUBJECT = "Science";
const GRADE = "Form 1";
const POINTS = 1; // every objective (MCQ) question is worth 1 mark
const PUBLIC_SUBDIR = "science-f1-c1";
const PUBLIC_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public", "questions", PUBLIC_SUBDIR);

const TITLE = "Science Form 1 — Chapter 1: Introduction to Science, Objective Questions (1.1–1.2)";
const DESCRIPTION =
  "30 objective questions from 1.1 Science and Life up to the laboratory apparatus in 1.2: fields of science " +
  "and careers, science in daily life in Malaysia, ethical use of technology, laboratory rules, safety " +
  "equipment and PPE, and the functions of laboratory apparatus.";

const col = (a, b) => (x, y) => `${a}: ${x} | ${b}: ${y}`;
const roman = (items) => items.map((t, i) => `${["I", "II", "III", "IV"][i]}. ${t}`).join("\n");
const PICS = ["A", "B", "C", "D"];

// [body, options A-D, answer, picture in public/questions/science-f1-c1]
// prettier-ignore
const QUESTIONS = [
  ["Which of the following best describes science?",
    ["A collection of opinions that are passed down from our grandparents",
     "A systematic field of knowledge that explains natural phenomena through observation and planned experiments",
     "The study of how to build machines only", "A set of rules made by the government"], "B"],
  ["Which field of science studies living things and the interactions among them?",
    ["Geology", "Chemistry", "Physics", "Biology"], "D"],
  ["Which career is matched with the correct field of science?",
    ["Seismologist", "Astronomy", "Meteorologist", "Meteorology", "Botanist", "Chemistry", "Optician", "Biology"]
      .reduce((a, _, i, s) => (i % 2 ? a : [...a, col("Career", "Field of science")(s[i], s[i + 1])]), []), "B"],
  ["The following information is about Puan Aini’s job.\n\nShe is a seismologist.\nShe studies earthquakes and the rocks, minerals and soil of the Earth.\n\nWhich field of science is her career under?",
    ["Geology", "Astronomy", "Meteorology", "Biology"], "A"],
  ["The following statements are about the careers in one field of science.\n\nWhich careers are in the field of CHEMISTRY?\n\n" +
    roman(["Pharmacist", "Forensic scientist", "Astronomer", "Geologist"]),
    ["I and III only", "II and IV only", "I and II only", "III and IV only"], "C"],
  ["Which aspect of life is matched with the correct real-life example in Malaysia?",
    [["Agriculture", "Wolbachia mosquitoes released in the Klang Valley"], ["Health", "MARDI’s MR315 rice variety"],
     ["Transportation", "MySejahtera app"], ["Energy efficiency", "Star-rating label on electrical appliances"]]
      .map(([a, b]) => col("Aspect", "Real-life example in Malaysia")(a, b)), "D"],
  ["Mr Lim wants to buy a refrigerator that uses the least electricity. Which star-rating label from the Energy Commission (Suruhanjaya Tenaga) should he look for?",
    ["1 star", "2 stars", "3 stars", "5 stars"], "D"],
  ["MARDI introduced the MR315 rice variety to replace MR219.\n\nWhat are the advantages of MR315?\n\n" +
    roman(["It gives a higher yield.", "It is more resistant to diseases such as rice blast.",
           "It can grow without water.", "It can grow without sunlight."]),
    ["I and II only", "I and III only", "II and IV only", "III and IV only"], "A"],
  ["Siti wants to buy a mobile phone online from a seller she does not know. What should she do before she pays?",
    ["Give her OTP number to the seller", "Click on every link the seller sends to her",
     "Check the seller’s bank account number at Semak Mule", "Share her online banking password with the seller"], "C"],
  ["A video on social media shows a famous person saying something that the person never said. The video was made using artificial intelligence (AI). What is this misuse called, and where can we check whether the news is true?",
    [["Deepfake", "sebenarnya.my"], ["Hacking", "MySejahtera"], ["Deepfake", "Semak Mule"], ["Plagiarism", "sebenarnya.my"]]
      .map(([a, b]) => col("Misuse", "Where to check")(a, b)), "A"],
  ["Which of the following is an example of plagiarism?",
    ["Writing an essay in your own words", "Copying an essay from the Internet and handing it in as your own work",
     "Writing down the sources of the information you used", "Buying original books and software"], "B"],
  ["Which of the following shows that a medicine is registered and safe to buy?",
    ["The price of the medicine is very cheap", "The medicine is sold through social media",
     "The box has a MAL registration number and a hologram", "The medicine is advertised by a famous person"], "C"],
  ["The following are some ways people use technology.\n\n" +
    roman(["Keeping passwords and personal data private", "Uploading a friend’s photo without permission",
           "Using polite words when chatting online", "Sharing viral news before checking whether it is true"]) +
    "\n\nWhich of them show the ETHICAL use of technology?",
    ["I and II only", "II and IV only", "III and IV only", "I and III only"], "D"],
  // ---- 1.2
  ["The following statements are about a science laboratory.\n\n" +
    roman(["Get the teacher’s permission before entering the laboratory.", "Eat in the laboratory if you are hungry.",
           "Report damaged apparatus to the teacher.", "Taste a chemical to find out what it is."]) +
    "\n\nWhich statements are RULES in the laboratory?",
    ["I and II only", "I and III only", "II and IV only", "III and IV only"], "B"],
  ["Ali broke a beaker during an experiment. What should he do?",
    ["Hide the broken beaker under the table", "Pick up the broken glass with his bare hands",
     "Report the accident to the teacher", "Take the broken beaker home"], "C"],
  ["When heating a liquid in a test tube, the mouth of the test tube must NOT point at yourself or others. Why?",
    ["The hot liquid may spurt out and cause injury", "The test tube will become cold faster",
     "The liquid will not boil", "The flame will go out"], "A"],
  ["A student needs to use concentrated hydrochloric acid, which gives off a pungent and harmful gas. Where should the experiment be carried out?",
    ["Laminar flow cabinet", "Safety shower", "Fume hood", "First aid kit"], "C"],
  ["Which personal protective equipment (PPE) is matched with its correct function?",
    [["Gloves", "Protect feet from spills and broken glass"], ["Safety goggles", "Protect eyes from chemical splashes"],
     ["Face mask", "Protects body and clothes from chemical spills"], ["Laboratory coat", "Stops you from inhaling pungent chemicals"]]
      .map(([a, b]) => col("PPE", "Function")(a, b)), "B"],
  ["The diagram shows a piece of safety equipment in the laboratory.\n\nWhat is the function of this equipment?",
    ["Treats minor injuries and cleans wounds", "Rinses chemicals from the eyes",
     "Used for microbiology experiments", "Puts out small fires on a person’s body or clothes"], "D", "q19.png"],
  ["The diagram shows a laminar flow cabinet.\n\nWhich experiment should be carried out in this cabinet?",
    ["Growing bacteria on agar", "Heating copper(II) sulphate", "Diluting concentrated acid", "Burning magnesium ribbon"], "A", "q20.png"],
  ["The diagram shows a piece of safety equipment.\n\nIn which situation should this equipment be used?",
    ["A student cuts a finger on broken glass", "A small fire starts on the table",
     "Concentrated acid splashes into a student’s eyes", "A student feels dizzy"], "C", "q21.png"],
  ["Which equipment is used to put out a small fire in the laboratory?", PICS, "B", "q22.png"],
  // ---- apparatus
  ["The diagram shows a laboratory apparatus.\n\nWhat is the function of this apparatus?",
    ["To measure the volume of liquids accurately", "To collect and contain gases",
     "To support the apparatus during heating", "To separate insoluble solids from a mixture"], "A", "q23.png"],
  ["Which apparatus is used to separate insoluble solids from a mixture?", PICS, "C", "q24.png"],
  ["Which apparatus is matched with its correct function?",
    [["Tripod stand", "To distribute heat evenly during heating"], ["Gas jar", "To collect and contain gases"],
     ["Crucible", "To measure the volume of liquids"], ["Conical flask", "To transfer a fixed volume of liquid"]]
      .map(([a, b]) => col("Apparatus", "Function")(a, b)), "B"],
  ["A student wants to heat 20 cm³ of a liquid in a tube. Which apparatus is the most suitable?",
    ["Boiling tube", "Test tube", "Burette", "Measuring cylinder"], "A"],
  ["Which apparatus is placed on a tripod stand to distribute heat evenly during heating?", PICS, "D", "q27.png"],
  ["A student needs to transfer exactly 25.0 cm³ of a solution into a conical flask. Which apparatus should be used?",
    ["Measuring cylinder", "Beaker", "Pipette", "Gas jar"], "C"],
  ["Which apparatus is used to hold a salt solution while it is heated to evaporate the water and obtain salt?",
    ["Evaporating dish", "Test tube", "Gas jar", "Filter funnel"], "A"],
  ["The diagram shows a laboratory apparatus.\n\nWhat is the function of this apparatus?",
    ["To distribute heat evenly during heating", "To hold or support an apparatus",
     "To collect and contain gases", "To measure the volume of liquids"], "B", "q30.png"],
];

// ---- checks before anything is written --------------------------------------
if (QUESTIONS.length !== 30) throw new Error(`Expected 30 questions, have ${QUESTIONS.length}.`);
const tally = { A: 0, B: 0, C: 0, D: 0 };
for (const [i, [body, options, answer, image]] of QUESTIONS.entries()) {
  if (!body || options.length !== 4) throw new Error(`Q${i + 1} needs a body and four options.`);
  if (new Set(options).size !== 4) throw new Error(`Q${i + 1} has two options the same.`);
  if (answer.length !== 1 || !"ABCD".includes(answer)) throw new Error(`Q${i + 1} answer ${answer} is not A-D.`);
  if (image && !fs.existsSync(path.join(PUBLIC_DIR, image))) throw new Error(`Q${i + 1}: ${image} is not drawn yet.`);
  tally[answer]++;
}
// The paper's own count: A 8, B 8, C 8, D 6.
if (`${tally.A}${tally.B}${tally.C}${tally.D}` !== "8886") throw new Error(`Answer spread ${JSON.stringify(tally)} is not the paper's.`);
console.log(TITLE);
console.log(`  ${QUESTIONS.length} questions, ${QUESTIONS.filter((q) => q[3]).length} with a picture`);
console.log(`  answer spread: ${Object.entries(tally).map(([k, v]) => `${k} ${v}`).join(", ")}`);

if (DRY_RUN) {
  for (const [i, [body, options, answer, image]] of QUESTIONS.entries()) {
    console.log(`\nQ${i + 1}\n${body}${image ? `\n[picture: ${image}]` : ""}`);
    console.log(`${options.map((t, j) => `  ${"ABCD"[j]}. ${t}`).join("\n")}\nanswer: ${answer}`);
  }
  process.exit(0);
}

// ---- import ---------------------------------------------------------------
const db = createClient({
  url: process.env.TURSO_DATABASE_URL.replace(/^libsql:\/\//, "https://"),
  authToken: process.env.TURSO_AUTH_TOKEN,
});
const id = () => crypto.randomUUID();
// Prisma's own text form for DateTime columns.
const iso = (ms) => new Date(ms).toISOString().replace("Z", "+00:00");

const dup = await db.execute({ sql: "SELECT id FROM QuestionSet WHERE title = ?", args: [TITLE] });
if (dup.rows.length) throw new Error(`A set called "${TITLE}" already exists - not importing twice.`);

const admin = await db.execute("SELECT id FROM User WHERE role = 'ADMIN' ORDER BY createdAt LIMIT 1");
const createdById = admin.rows[0].id;

const setId = id();
const base = Date.now();
const writes = [
  {
    sql: `INSERT INTO QuestionSet (id, title, description, subject, isActive, isReleased, createdAt, updatedAt, createdById, bilingual)
          VALUES (?, ?, ?, ?, 1, 0, ?, ?, ?, 0)`,
    args: [setId, TITLE, DESCRIPTION, SUBJECT, iso(base), iso(base), createdById],
  },
  {
    sql: `INSERT INTO QuestionSetGrade (id, questionSetId, grade, createdAt) VALUES (?, ?, ?, ?)`,
    args: [id(), setId, GRADE, iso(base)],
  },
];
for (const [i, [body, options, answer, image]] of QUESTIONS.entries()) {
  const qid = id();
  // One millisecond apart: students see questions in createdAt order.
  const at = iso(base + 1 + i);
  writes.push({
    sql: `INSERT INTO Question (id, body, explanation, diagramUrl, type, points, isActive, createdAt, updatedAt, questionSetId, createdById)
          VALUES (?, ?, NULL, ?, 'MULTIPLE_CHOICE', ?, 1, ?, ?, ?, ?)`,
    args: [qid, body, image ? `/questions/${PUBLIC_SUBDIR}/${image}` : null, POINTS, at, at, setId, createdById],
  });
  for (const [j, text] of options.entries()) {
    writes.push({
      sql: `INSERT INTO Choice (id, text, isCorrect, "order", questionId) VALUES (?, ?, ?, ?, ?)`,
      args: [id(), text, "ABCD"[j] === answer ? 1 : 0, j, qid],
    });
  }
}

// All or nothing, so a failure part-way cannot leave half a set.
await db.batch(writes, "write");
console.log(`imported ${setId}: ${TITLE}`);
