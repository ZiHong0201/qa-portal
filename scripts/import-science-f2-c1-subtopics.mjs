// Adds two Form 2 Science sets of 10 objective questions each on
// Chapter 1: Biodiversity, one set per subtopic:
//   Subtopic 1.1 Diversity of Organisms
//   Subtopic 1.2 Classification of Organisms
//
// English only. Options laid out as a table are "Column: value | Column:
// value"; the portal draws them as tables (src/lib/table-text.ts).
// Four questions have a diagram, drawn by scripts/draw-science-f2-c1-diagrams.py
// into public/questions/science-f2-c1/ (run it first). Like the other
// diagrams in public/, they show on the live site once this is deployed.
// The sets go in unreleased; a teacher releases them from the set's page.
//
// Usage:
//   node scripts/import-science-f2-c1-subtopics.mjs --dry-run
//   node scripts/import-science-f2-c1-subtopics.mjs
import "dotenv/config";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";
import { createClient } from "@libsql/client";

const DRY_RUN = process.argv.includes("--dry-run");

const SUBJECT = "Science";
const GRADE = "Form 2";
const POINTS = 1; // every objective (MCQ) question is worth 1 mark
const PUBLIC_SUBDIR = "science-f2-c1";
const PUBLIC_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public", "questions", PUBLIC_SUBDIR);

const col = (a, b) => (x, y) => `${a}: ${x} | ${b}: ${y}`;
const groupTrait = col("Group", "Characteristic");
const stageXY = col("Stage X", "Stage Y");
const qr = col("Q", "R");

// [body, options A-D, answer, diagram in public/questions/science-f2-c1]
// prettier-ignore
const DIVERSITY = [
  ["Malaysia is one of the megadiverse countries in the world. What does this statement mean?",
    ["Malaysia has a large population",
     "Malaysia has a very large number and variety of species of organisms",
     "Malaysia has the largest forest area in the world",
     "Malaysia only has rainforest animals and plants"], "B"],
  ["Why are the tropical rainforests in Malaysia rich in biodiversity?",
    ["Low temperature and long cold seasons", "Dry soil and little rainfall",
     "Hot and humid climate with rainfall all year round", "Little sunlight throughout the year"], "C"],
  ["Which of the following habitats are found in Malaysia and are rich in biodiversity?\n\nI. Tropical rainforest\nII. Mangrove swamp\nIII. Coral reef\nIV. Desert",
    ["I and II only", "I, II and III only", "II, III and IV only", "I, II, III and IV"], "B"],
  ["Which of the following shows the importance of biodiversity in medicine?",
    ["Rubber trees produce latex to make tyres", "Forest reserves attract tourists for eco-tourism",
     "Tree roots reduce soil erosion", "The periwinkle plant is used to produce cancer medicine"], "D"],
  ["Many mangrove swamps are cleared to build seaside resorts. What is the most likely effect?",
    ["The coast is more easily eroded by waves", "The number of fish species in the area increases",
     "The seawater in the area becomes clearer", "More birds migrate to the area"], "A"],
  ["Which of the following human activities threaten biodiversity?\n\nI. Uncontrolled logging\nII. Open burning\nIII. Reforestation\nIV. Illegal hunting",
    ["I and III only", "II and III only", "I, II and IV only", "I, II, III and IV"], "C"],
  ["Diagram 1 shows the number of animal species recorded in Forest K from 2000 to 2020.\n\nWhat is the most likely reason for the change after 2010?",
    ["Forest K was gazetted as a national park", "Large parts of Forest K were cleared for development",
     "Trees were replanted in Forest K", "A seed bank was set up near Forest K"], "B", "s1-q07.png"],
  ["Which of the following practices helps to maintain biodiversity in forest management?",
    ["Cutting down all the trees in an area at once", "Burning forests to clear land for farming",
     "Planting only one type of crop over a large area", "Selective logging and replanting of trees"], "D"],
  ["What is the purpose of setting up a seed bank?",
    ["To store seeds of many plant species so that they do not become extinct",
     "To sell seeds to farmers at low prices", "To produce fertiliser from seeds",
     "To reduce the number of wild plant species"], "A"],
  ["The number of bees in an area decreases greatly because of the use of pesticides. What is the effect on the flowering plants in the area?",
    ["Flowering plants produce more flowers", "Flowering plants grow faster",
     "Pollination decreases, so fewer fruits and seeds are produced", "Flowering plants no longer need sunlight"], "C"],
];

// prettier-ignore
const CLASSIFICATION = [
  ["Why do scientists classify organisms into groups?",
    ["So that organisms are easier to study and identify systematically", "So that organisms do not become extinct",
     "So that the number of organisms increases", "So that organisms can live in the same habitat"], "A"],
  ["Which of the following correctly matches a vertebrate group with its characteristic?",
    [groupTrait("Fish", "Breathes through lungs"), groupTrait("Reptile", "Body is covered with feathers"),
     groupTrait("Amphibian", "Moist and slimy skin"), groupTrait("Mammal", "Body is covered with dry scales")], "C"],
  ["Diagram 1 shows the life cycle of a frog.\n\nWhich of the following is correct about the breathing organs of the frog at stages X and Y?",
    [stageXY("Lungs", "Gills"), stageXY("Gills", "Gills and moist skin"),
     stageXY("Moist skin", "Lungs only"), stageXY("Gills", "Lungs and moist skin")], "D", "s2-q03.png"],
  ["A bat can fly and has wings, but it is classified as a mammal. Why?",
    ["It lays eggs and incubates them", "Its body has fur, it gives birth to young and feeds them with milk",
     "It is active at night", "Its body temperature changes with the surrounding temperature"], "B"],
  ["Which of the following animals has a soft body, has no legs and is protected by a shell?",
    ["Earthworm", "Spider", "Crab", "Snail"], "D"],
  ["Earthworms and leeches are classified in the same group. What characteristic do both animals share?",
    ["Soft segmented body and no legs", "Has three pairs of jointed legs",
     "Has a backbone", "Body is protected by a hard shell"], "A"],
  ["Which of the following non-flowering plants reproduces by seeds?",
    ["Fern", "Moss", "Pine tree", "Seaweed"], "C"],
  ["Which of the following are characteristics of ferns?\n\nI. Reproduce by spores\nII. Have true roots, stems and leaves\nIII. Produce flowers\nIV. Have vascular tissue",
    ["I and II only", "II and III only", "I, II and IV only", "I, II, III and IV"], "C"],
  ["Diagram 2 shows the leaf and the root of plant X.\n\nWhich of the following could be plant X?",
    ["Maize", "Paddy", "Hibiscus", "Coconut tree"], "C", "s2-q09.png"],
  ["Diagram 3 shows a dichotomous key for four animals, P, Q, R and S.\n\nWhich of the following could be Q and R?",
    [qr("Cat", "Butterfly"), qr("Pigeon", "Earthworm"), qr("Cat", "Earthworm"), qr("Butterfly", "Cat")], "A", "s2-q10.png"],
];

const SETS = [
  {
    title: "Science Form 2 — Chapter 1: Biodiversity, Subtopic 1.1: Diversity of Organisms",
    description:
      "10 objective questions on the diversity of organisms: what biodiversity is, why Malaysia is rich in it, " +
      "its importance, the threats to it, and how it is conserved and preserved.",
    questions: DIVERSITY,
  },
  {
    title: "Science Form 2 — Chapter 1: Biodiversity, Subtopic 1.2: Classification of Organisms",
    description:
      "10 objective questions on classifying organisms: vertebrate groups, invertebrates, flowering and " +
      "non-flowering plants, monocotyledons and dicotyledons, and using a dichotomous key.",
    questions: CLASSIFICATION,
  },
];

// ---- checks before anything is written --------------------------------------
for (const set of SETS) {
  if (set.questions.length !== 10) throw new Error(`${set.title}: expected 10 questions, have ${set.questions.length}.`);
  const tally = { A: 0, B: 0, C: 0, D: 0 };
  for (const [i, [body, options, answer, image]] of set.questions.entries()) {
    if (!body || options.length !== 4) throw new Error(`${set.title} Q${i + 1} needs a body and four options.`);
    if (new Set(options).size !== 4) throw new Error(`${set.title} Q${i + 1} has two options the same.`);
    if (answer.length !== 1 || !"ABCD".includes(answer)) throw new Error(`${set.title} Q${i + 1} answer ${answer} is not A-D.`);
    if (image && !fs.existsSync(path.join(PUBLIC_DIR, image))) throw new Error(`${set.title} Q${i + 1}: ${image} is not drawn yet.`);
    tally[answer]++;
  }
  console.log(set.title);
  console.log(`  ${set.questions.length} questions, ${set.questions.filter((q) => q[3]).length} with a diagram`);
  console.log(`  answer spread: ${Object.entries(tally).map(([k, v]) => `${k} ${v}`).join(", ")}`);
}

if (DRY_RUN) {
  for (const set of SETS) {
    console.log(`\n==== ${set.title}`);
    for (const [i, [body, options, answer, image]] of set.questions.entries()) {
      console.log(`\nQ${i + 1}\n${body}${image ? `\n[diagram: ${image}]` : ""}`);
      console.log(`${options.map((t, j) => `  ${"ABCD"[j]}. ${t}`).join("\n")}\nanswer: ${answer}`);
    }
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

for (const set of SETS) {
  const dup = await db.execute({ sql: "SELECT id FROM QuestionSet WHERE title = ?", args: [set.title] });
  if (dup.rows.length) throw new Error(`A set called "${set.title}" already exists - not importing twice.`);
}

const admin = await db.execute("SELECT id FROM User WHERE role = 'ADMIN' ORDER BY createdAt LIMIT 1");
const createdById = admin.rows[0].id;

const writes = [];
const setIds = [];
let clock = Date.now();
for (const set of SETS) {
  const setId = id();
  setIds.push(setId);
  // 1.1 a moment before 1.2, so they list in subtopic order.
  const base = clock;
  clock += 1000;
  writes.push(
    {
      sql: `INSERT INTO QuestionSet (id, title, description, subject, isActive, isReleased, createdAt, updatedAt, createdById, bilingual)
            VALUES (?, ?, ?, ?, 1, 0, ?, ?, ?, 0)`,
      args: [setId, set.title, set.description, SUBJECT, iso(base), iso(base), createdById],
    },
    {
      sql: `INSERT INTO QuestionSetGrade (id, questionSetId, grade, createdAt) VALUES (?, ?, ?, ?)`,
      args: [id(), setId, GRADE, iso(base)],
    }
  );
  for (const [i, [body, options, answer, image]] of set.questions.entries()) {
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
}

// All or nothing, so a failure part-way cannot leave half a set.
await db.batch(writes, "write");
for (const [k, set] of SETS.entries()) console.log(`imported ${setIds[k]}: ${set.title}`);
