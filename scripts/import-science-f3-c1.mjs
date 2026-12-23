// Imports Section A (the 15 objective questions) of each of the two Form 3
// Science Chapter 1 question sets as its own set:
//   "F3SciC1 Eye - Answers.pdf"  -> Question Set 1: The Eye
//   "F3SciC1 Ear - Answers.pdf"  -> Question Set 2: The Ear
// Section B in both is structured questions and is left out, as with the
// other Science papers.
//
// Answers are the ones marked in the answer PDFs. Options laid out as a
// table in the paper are rows of "Column: value | Column: value", and the
// table in Ear Q12 is rows of "cell | cell"; the portal draws both as tables
// (src/lib/table-text.ts).
// The sets go in unreleased, as new sets made in admin do; a teacher
// releases them from the set's page.
//
// Usage (figDir is the _build_F3C1_sets/fig folder beside the PDFs):
//   node scripts/import-science-f3-c1.mjs <figDir> --dry-run
//   node scripts/import-science-f3-c1.mjs <figDir>
import "dotenv/config";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";
import { createClient } from "@libsql/client";

const HERE = path.dirname(fileURLToPath(import.meta.url));

const [figDir] = process.argv.slice(2);
const DRY_RUN = process.argv.includes("--dry-run");

const SUBJECT = "Science";
const GRADE = "Form 3";
const POINTS = 1; // every objective (MCQ) question is worth 1 mark
const PUBLIC_SUBDIR = "science-f3-c1";

const col = (a, b) => (x, y) => `${a}: ${x} | ${b}: ${y}`;
const rodCone = col("Rod cell", "Cone cell");
const orientSize = col("Orientation of image", "Size of image");
const defectLens = col("Defect of sight", "Lens used to correct it");
const imageCause = col("Image of a near object is formed", "Cause");
const causeLens = col("Cause", "Lens used to correct it");
const partRegion = col("Part of the ear", "Region");

// [body, options A-D, answer, diagram in figDir]
// prettier-ignore
const EYE = [
  ["Which part of the eye controls the size of the pupil?",
    ["Cornea", "Iris", "Ciliary muscle", "Retina"], "B"],
  ["Which part of the eye contains photoreceptors that detect light and produce nerve impulses?",
    ["Choroid", "Sclera", "Retina", "Conjunctiva"], "C"],
  ["The following information shows the functions of a part of the eye.\n\n• Supplies oxygen and nutrients to the eye.\n• Prevents the reflection of light inside the eye.\n\nWhich part of the eye has these functions?",
    ["Sclera", "Choroid", "Retina", "Conjunctiva"], "B"],
  ["Which part of the eye changes the thickness of the eye lens?",
    ["Iris", "Ciliary muscle", "Cornea", "Optic nerve"], "B"],
  ["Which part of the retina is the most sensitive to light because it has the most photoreceptors?",
    ["Blind spot", "Yellow spot", "Pupil", "Choroid"], "B"],
  ["Which of the following is correct about rod cells and cone cells?",
    [rodCone("Sensitive to colour", "Sensitive to light intensity"),
     rodCone("Sensitive to light intensity", "Sensitive to colour under bright conditions"),
     rodCone("Three types: red, green and blue", "Not sensitive to colour"),
     rodCone("Works only in bright light", "Works only in dim light")], "B"],
  ["Which of the following shows the correct path of light through the eye to the retina?",
    ["Cornea → aqueous humour → pupil → eye lens → vitreous humour → retina",
     "Cornea → pupil → aqueous humour → vitreous humour → eye lens → retina",
     "Pupil → cornea → eye lens → aqueous humour → vitreous humour → retina",
     "Cornea → aqueous humour → eye lens → pupil → vitreous humour → retina"], "A"],
  ["Which of the following describes the image formed on the retina?",
    [orientSize("Upright", "Larger than the object"), orientSize("Upright", "Smaller than the object"),
     orientSize("Inverted", "Larger than the object"), orientSize("Inverted", "Smaller than the object")], "D"],
  ["The following statements are about the blind spot.\n\nI. It has no photoreceptors.\nII. It is the point where the optic nerve leaves the eye.\nIII. It is the part of the retina that is most sensitive to light.\nIV. No image is formed on it.\n\nWhich of the statements are correct?",
    ["I and III only", "II and IV only", "I, II and IV only", "I, II, III and IV"], "C"],
  ["Diagram 1 shows the eye of a student looking at a distant object. X is the point where the image is formed.\n\nWhich lens can be used to correct the sight of the student?",
    ["Convex lens", "Concave lens", "Cylindrical lens", "Plane glass"], "B", "defect_myopia.png"],
  ["Siti cannot see the writing on the whiteboard clearly when she sits at the back of the class, but she can read her book clearly. Which of the following is correct about her sight?",
    [defectLens("Long-sightedness", "Convex lens"), defectLens("Short-sightedness", "Concave lens"),
     defectLens("Long-sightedness", "Concave lens"), defectLens("Short-sightedness", "Convex lens")], "B"],
  ["Mr. Lim cannot see near objects clearly. Which of the following explains his defect of sight?",
    [imageCause("Behind the retina", "The eye lens is too thin"), imageCause("Behind the retina", "The eyeball is too long"),
     imageCause("In front of the retina", "The eye lens is too thick"), imageCause("In front of the retina", "The eyeball is too short")], "A"],
  ["Which of the following is correct about astigmatism?",
    [causeLens("Uneven curvature of the cornea or eye lens", "Cylindrical lens"),
     causeLens("Uneven curvature of the cornea or eye lens", "Concave lens"),
     causeLens("The eyeball is too long", "Cylindrical lens"),
     causeLens("The eye lens is too thin", "Convex lens")], "A"],
  ["Two lines of the same length look as if they have different lengths because of the arrows at their ends. What causes this optical illusion?",
    ["The image of the lines falls on the blind spot.",
     "The brain cannot interpret the lines accurately because of the distractions around them.",
     "The eye lens is too thick to focus the image.",
     "There is not enough light for the cone cells to work."], "B"],
  ["An owl has both eyes in front of its head. What is the advantage of this type of vision to the owl?",
    ["It has a wide field of vision.", "It can detect enemies coming from any direction.",
     "It can estimate the distance of its prey accurately.", "It sees two-dimensional (2D) images."], "C"],
];

// prettier-ignore
const EAR = [
  ["Which part of the ear collects and directs sound waves into the ear canal?",
    ["Eardrum", "Earlobe (pinna)", "Cochlea", "Ossicles"], "B"],
  ["What is the function of the ossicles?",
    ["To detect sound vibrations and produce nerve impulses",
     "To amplify sound vibrations and transfer them to the oval window",
     "To balance the air pressure on both sides of the eardrum",
     "To send nerve impulses to the brain"], "B"],
  ["Which part of the ear transfers sound vibrations from the ossicles to the cochlea?",
    ["Eardrum", "Oval window", "Ear canal", "Auditory nerve"], "B"],
  ["Which part of the ear detects sound vibrations and converts them into nerve impulses?",
    ["Eardrum", "Oval window", "Cochlea", "Eustachian tube"], "C"],
  ["The following information shows the functions of a part of the ear.\n\n• Receives sound vibrations.\n• Transfers the vibrations to the ossicles.\n\nWhich part of the ear has these functions?",
    ["Eardrum", "Oval window", "Earlobe", "Cochlea"], "A"],
  ["Which part of the ear is matched correctly with its region?",
    [partRegion("Eardrum", "Inner ear"), partRegion("Cochlea", "Middle ear"),
     partRegion("Ossicles", "Middle ear"), partRegion("Ear canal", "Inner ear")], "C"],
  ["Which of the following shows the correct path of sound in the ear?",
    ["Earlobe → ear canal → eardrum → ossicles → oval window → cochlea → auditory nerve",
     "Earlobe → eardrum → ear canal → ossicles → cochlea → oval window → auditory nerve",
     "Ear canal → earlobe → eardrum → oval window → ossicles → cochlea → auditory nerve",
     "Earlobe → ear canal → ossicles → eardrum → oval window → auditory nerve → cochlea"], "A"],
  ["What is the function of the semicircular canals?",
    ["To detect sound waves", "To detect the position of the head and help to balance the body",
     "To amplify sound vibrations", "To balance the air pressure in the middle ear"], "B"],
  ["When an aeroplane takes off, a passenger feels discomfort in his ears. The discomfort goes away when he swallows or chews gum. Which part of the ear is involved?",
    ["Ear canal", "Eustachian tube", "Cochlea", "Semicircular canals"], "B"],
  ["Which nerve carries nerve impulses from the cochlea to the brain?",
    ["Optic nerve", "Auditory nerve", "Motor nerve", "Spinal nerve"], "B"],
  ["Which of the following sounds cannot be heard by humans?",
    ["15 Hz", "200 Hz", "5 000 Hz", "19 000 Hz"], "A"],
  ["The table shows the hearing range of four animals.\n\nAnimal | Hearing range (Hz)\nHuman | 20 – 20 000\nElephant | 16 – 12 000\nDog | 67 – 45 000\nBat | 2 000 – 110 000\n\nA dog whistle produces a sound with a frequency of 30 000 Hz. Which animals can hear the sound?",
    ["Human and elephant", "Dog only", "Dog and bat", "Elephant, dog and bat"], "C"],
  ["A doctor wants to listen to the heartbeat of a patient. Which device should he use?",
    ["Stethoscope", "Loudspeaker", "Binoculars", "Microscope"], "A"],
  ["Which of the following can help a person whose cochlea is damaged to hear?\n\nI. Hearing aid\nII. Cochlear implant\nIII. Cylindrical lens",
    ["I only", "I and II only", "II and III only", "I, II and III"], "B"],
  ["What is the advantage of stereophonic hearing to animals?",
    ["They can hear sounds of very high frequency.", "They can determine the direction of a sound accurately.",
     "They can hear very soft sounds.", "They can balance their bodies while moving."], "B"],
];

const SETS = [
  {
    key: "eye",
    title: "Science Form 3 — Chapter 1: Stimuli and Responses, Set 1: The Eye",
    description:
      "15 objective questions on the sense of sight: the structure and functions of the eye, " +
      "the path of light, rod and cone cells, the blind spot, defects of sight and their " +
      "correction, optical illusions, and stereoscopic and monocular vision.",
    questions: EYE,
  },
  {
    key: "ear",
    title: "Science Form 3 — Chapter 1: Stimuli and Responses, Set 2: The Ear",
    description:
      "15 objective questions on the sense of hearing: the structure and functions of the ear, " +
      "the path of sound, balance and the Eustachian tube, hearing ranges of animals, " +
      "devices that help hearing, and stereophonic hearing.",
    questions: EAR,
  },
];

if (!figDir) {
  console.error("Usage: node scripts/import-science-f3-c1.mjs <figDir> [--dry-run]");
  process.exit(1);
}

// ---- checks before anything is written --------------------------------------
for (const set of SETS) {
  const tally = { A: 0, B: 0, C: 0, D: 0 };
  for (const [i, [body, options, answer, image]] of set.questions.entries()) {
    if (!body || options.length !== 4) throw new Error(`${set.key} Q${i + 1} needs a body and four options.`);
    if (new Set(options).size !== 4) throw new Error(`${set.key} Q${i + 1} has two options the same.`);
    if (!"ABCD".includes(answer) || answer.length !== 1) throw new Error(`${set.key} Q${i + 1} answer ${answer} is not A-D.`);
    if (image && !fs.existsSync(path.join(figDir, image))) throw new Error(`${set.key} Q${i + 1}: ${image} not in ${figDir}.`);
    tally[answer]++;
  }
  console.log(`${set.title}`);
  console.log(`  ${set.questions.length} questions, ${set.questions.filter((q) => q[3]).length} with a diagram`);
  console.log(`  answer spread: ${Object.entries(tally).map(([k, v]) => `${k} ${v}`).join(", ")}`);
}

if (DRY_RUN) {
  for (const [key, n] of [["eye", 5], ["eye", 9], ["ear", 11]]) {
    const [body, options, answer, image] = SETS.find((s) => s.key === key).questions[n];
    console.log(`\nsample - ${key} Q${n + 1} body:\n${body}${image ? `\nimage: ${image}` : ""}`);
    console.log(`options:\n${options.map((o, j) => `  ${"ABCD"[j]}. ${o}`).join("\n")}\nanswer: ${answer}`);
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

const publicDir = path.join(HERE, "..", "public", "questions", PUBLIC_SUBDIR);
fs.mkdirSync(publicDir, { recursive: true });

const statements = [];
const setIds = [];
let clock = Date.now();
for (const set of SETS) {
  const setId = id();
  setIds.push(setId);
  // The Eye set a moment before the Ear set, so they list in paper order.
  const base = clock;
  clock += 1000;
  statements.push(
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
    let diagramUrl = null;
    if (image) {
      const name = `${set.key}-q${String(i + 1).padStart(2, "0")}.png`;
      fs.copyFileSync(path.join(figDir, image), path.join(publicDir, name));
      diagramUrl = `/questions/${PUBLIC_SUBDIR}/${name}`;
    }
    const qid = id();
    // One millisecond apart: students see questions in createdAt order, and a
    // tie would let two of them swap places.
    const at = iso(base + 1 + i);
    statements.push({
      sql: `INSERT INTO Question (id, body, explanation, diagramUrl, type, points, isActive, createdAt, updatedAt, questionSetId, createdById)
            VALUES (?, ?, NULL, ?, 'MULTIPLE_CHOICE', ?, 1, ?, ?, ?, ?)`,
      args: [qid, body, diagramUrl, POINTS, at, at, setId, createdById],
    });
    for (const [j, text] of options.entries()) {
      statements.push({
        sql: `INSERT INTO Choice (id, text, isCorrect, "order", questionId) VALUES (?, ?, ?, ?, ?)`,
        args: [id(), text, "ABCD"[j] === answer ? 1 : 0, j, qid],
      });
    }
  }
}

// All or nothing: one transaction, so a failure part-way cannot leave half a
// set in the portal.
await db.batch(statements, "write");
for (const [k, set] of SETS.entries()) console.log(`imported ${set.key} set ${setIds[k]}: ${set.questions.length} questions`);
