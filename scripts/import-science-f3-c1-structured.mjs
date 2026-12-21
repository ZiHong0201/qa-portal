// Imports Section B (the 5 structured questions) of each of the two Form 3
// Science Chapter 1 question sets. Section A (objective) went in earlier
// through scripts/import-science-f3-c1.mjs.
//   "F3SciC1 Eye - Questions.pdf"  -> Set 1: The Eye, Section B
//   "F3SciC1 Ear - Questions.pdf"  -> Set 2: The Ear, Section B
//
// Text, marks and marking schemes come from the papers' build sources
// (_build_F3C1_sets/content_eye.py, content_ear.py), checked against the PDFs.
// Each structured question is a QuestionStem with FREE_RESPONSE parts, stored
// the way src/lib/actions/structured.ts stores them. A part split into (i),
// (ii) is one portal part per sub-part, with the lead-in written into it.
// Fill-in tables and flow charts become a table or a numbered-blank line
// that the student answers in writing.
//
// Both sets go in unreleased, tagged Paper 2 Bahagian B (the papers call it
// Section B), for Form 3. A teacher releases them from the set's page.
//
// Usage (figDir is the _build_F3C1_sets/fig folder beside the PDFs):
//   node scripts/import-science-f3-c1-structured.mjs <figDir> --dry-run
//   node scripts/import-science-f3-c1-structured.mjs <figDir>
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
const PAPER = "P2B";
const PUBLIC_SUBDIR = "science-f3-c1";

// [label, body, marks, marking scheme]
const P = (label, body, marks, scheme) => ({ label, body, marks, scheme });

// prettier-ignore
const EYE = [
  {
    stem: "Diagram 2 shows the structure of the human eye.",
    image: "eye_lettered.png",
    parts: [
      P("(a)", "Name the parts labelled P, R and V.", 3, "P: Cornea\nR: Eye lens\nV: Retina"),
      P("(b)", "State the function of Q.", 1, "Controls the size of the pupil."),
      P("(c)(i)", "Part W is the most sensitive to light. Name part W.", 1, "Yellow spot (fovea)"),
      P("(c)(ii)", "Explain why W is the most sensitive to light.", 1, "It has the most photoreceptors."),
      P("(d)", "Explain how part S helps us to see both near and far objects clearly.", 2,
        "M1: S (ciliary muscle) changes the thickness of the eye lens (R),\nM2: so that light from near or far objects is focused onto the retina."),
      P("(e)", "State one function of T and one function of U.", 2,
        "T (sclera): maintains the shape of the eye / protects the eyeball.\nU (choroid): supplies oxygen and nutrients / prevents reflection of light."),
    ],
  },
  {
    stem: "The mechanism of sight involves several parts of the eye and the brain.",
    parts: [
      P("(a)", "The following are parts of the eye that light passes through.\n\nRetina, Pupil, Eye lens, Cornea, Vitreous humour, Aqueous humour\n\nArrange the parts in the correct order of the path of light.", 2,
        "Cornea → Aqueous humour → Pupil → Eye lens → Vitreous humour → Retina"),
      P("(b)", "Name the two types of photoreceptors on the retina and state what each of them detects.", 2,
        "M1: Rod cell – sensitive to light intensity (brightness).\nM2: Cone cell – sensitive to colour (under bright conditions)."),
      P("(c)", "Explain why we cannot see the colours of objects clearly in a dim room.", 2,
        "M1: Cone cells detect colour only under bright conditions.\nM2: In dim light only the rod cells work, which detect brightness, not colour."),
      P("(d)", "The photoreceptors produce nerve impulses. Describe what happens to the nerve impulses until we see the object.", 2,
        "M1: The optic nerve carries the nerve impulses to the brain.\nM2: The brain interprets the impulses and we see the image of the object."),
      P("(e)", "State two characteristics of the image formed on the retina.", 2,
        "M1: Inverted (upside down)\nM2: Smaller than the object"),
    ],
  },
  {
    stem: "Ahmad closes his left eye and looks at the cross with his right eye. He moves the card in Diagram 3 slowly towards his face. At a certain distance, the black dot disappears.",
    image: "blind_spot_card.png",
    parts: [
      P("(a)", "Name the part of the retina where the image of the dot falls when the dot disappears.", 1, "Blind spot"),
      P("(b)", "Explain why the dot cannot be seen at that distance.", 2,
        "M1: The blind spot has no photoreceptors,\nM2: so no nerve impulses are produced / no image is formed."),
      P("(c)", "Ahmad opens both eyes and he can see the dot again. Explain why.", 2,
        "M1: The image of the dot cannot fall on the blind spots of both eyes at the same time,\nM2: so the other eye still detects the dot."),
      P("(d)", "The blind spot is one limitation of sight. State one other limitation of sight.", 1,
        "Optical illusion / cannot see very tiny or very distant objects."),
      P("(e)(i)", "Name a device that can be used to view a baby in the mother’s uterus.", 1, "Ultrasound machine"),
      P("(e)(ii)", "Name a device that can be used to view the bones in the body.", 1, "X-ray machine"),
      P("(e)(iii)", "Name a device that can be used to view very tiny objects such as cells.", 1, "Light microscope"),
    ],
  },
  {
    stem: "Diagram 4 shows the eye of a student looking at a distant object. X is the point where the image is formed.",
    image: "defect_myopia.png",
    parts: [
      P("(a)", "Name the defect of sight shown in Diagram 4.", 1, "Short-sightedness (myopia)"),
      P("(b)", "State two possible causes of this defect.", 2, "M1: The eye lens is too thick.\nM2: The eyeball is too long."),
      P("(c)", "Name the type of lens used to correct this defect.", 1, "Concave lens"),
      P("(d)", "Explain how the lens in (c) corrects the defect.", 2,
        "M1: The concave lens diverges (spreads out) the light rays before they enter the eye,\nM2: so the image is focused on the retina."),
      P("(e)(i)", "Puan Aminah, aged 55, has to hold her newspaper far from her eyes to read it clearly. Name her defect of sight.", 1,
        "Long-sightedness (presbyopia)"),
      P("(e)(ii)", "Name the lens used to correct Puan Aminah’s defect of sight.", 1, "Convex lens"),
    ],
  },
  {
    stem: "An owl is a predator that hunts mice. A rabbit is a prey animal.",
    parts: [
      P("(a)(i)", "State the type of vision of the owl.", 1, "Stereoscopic vision"),
      P("(a)(ii)", "State the type of vision of the rabbit.", 1, "Monocular vision"),
      P("(b)", [
        "Complete the table to compare the vision of the owl and the rabbit.",
        "",
        "Aspect | Owl | Rabbit",
        "Position of the eyes | In front of the head | At the sides of the head",
        "Field of vision |  | ",
        "Overlap of the fields of vision |  | ",
        "Type of image |  | ",
      ].join("\n"), 3,
        "Field of vision: Owl – narrow; Rabbit – wide\nOverlap of the fields of vision: Owl – overlap; Rabbit – do not overlap / overlap slightly\nType of image: Owl – three-dimensional (3D); Rabbit – two-dimensional (2D)\n1 mark for each correct row"),
      P("(c)(i)", "Explain how its type of vision helps the owl to hunt.", 1,
        "It can estimate the distance of its prey accurately."),
      P("(c)(ii)", "Explain how its type of vision helps the rabbit to survive.", 1,
        "Its wide field of vision lets it detect enemies from any direction."),
    ],
  },
];

// prettier-ignore
const EAR = [
  {
    stem: "Diagram 1 shows the structure of the human ear.",
    image: "ear_lettered.png",
    parts: [
      P("(a)", "Name the parts labelled P, R, S and V.", 4, "P: Earlobe (pinna)\nR: Eardrum\nS: Ossicles\nV: Cochlea"),
      P("(b)", "State the function of P.", 1, "Collects and directs sound waves into the ear canal."),
      P("(c)(i)", "Which letter, P, Q, R, S, T, U, V, W or X, shows the part that balances the air pressure on both sides of the eardrum?", 1, "X"),
      P("(c)(ii)", "Which letter, P, Q, R, S, T, U, V, W or X, shows the part that sends nerve impulses from the cochlea to the brain?", 1, "W"),
      P("(d)", "Part U is not involved in hearing. State the function of U.", 1,
        "Detects the position of the head and helps to balance the body."),
      P("(e)", "Explain what happens to the hearing of a person if part W is damaged.", 2,
        "M1: Nerve impulses from the cochlea cannot be sent to the brain,\nM2: so the brain cannot interpret the sound / the person cannot hear (deaf)."),
    ],
  },
  {
    stem: "The mechanism of hearing changes sound waves into nerve impulses that are sent to the brain.",
    parts: [
      P("(a)", "Complete the flow chart of the path of sound in the ear. Write the parts for blanks 1, 2 and 3.\n\nSound waves → Earlobe → [ 1 ] → Eardrum → [ 2 ] → Oval window → [ 3 ] → Auditory nerve → Brain", 3,
        "1: Ear canal\n2: Ossicles\n3: Cochlea"),
      P("(b)(i)", "State the form in which the sound travels in the ear canal.", 1, "Sound waves"),
      P("(b)(ii)", "State the form in which the sound travels in the ossicles.", 1, "Sound vibrations"),
      P("(b)(iii)", "State the form in which the sound travels in the auditory nerve.", 1, "Nerve impulses"),
      P("(c)", "Explain the role of the ossicles in hearing.", 2,
        "M1: The ossicles amplify the vibrations from the eardrum\nM2: and transfer them through the oval window to the cochlea."),
      P("(d)", "Where is the sound interpreted?", 1, "In the brain"),
    ],
  },
  {
    stem: "Mei Ling felt pain in her ears and could not hear clearly when the aeroplane she was in was landing. Her mother asked her to swallow or chew gum.",
    parts: [
      P("(a)", "Name the part of the ear that balances the air pressure on both sides of the eardrum.", 1, "Eustachian tube"),
      P("(b)", "Explain why Mei Ling felt pain and could not hear clearly.", 3,
        "M1: The air pressure outside differs from the air pressure in the middle ear.\nM2: The eardrum is pushed to one side / stretched, which causes pain.\nM3: The eardrum cannot vibrate freely, so she cannot hear clearly."),
      P("(c)", "Explain how swallowing or chewing gum helps Mei Ling.", 2,
        "M1: It opens the Eustachian tube,\nM2: so the air pressure on both sides of the eardrum becomes equal."),
    ],
  },
  {
    stem: [
      "Table 1 shows the hearing range of five animals.",
      "",
      "Animal | Hearing range (Hz)",
      "Human | 20 – 20 000",
      "Elephant | 16 – 12 000",
      "Dog | 67 – 45 000",
      "Rat | 200 – 80 000",
      "Bat | 2 000 – 110 000",
    ].join("\n"),
    parts: [
      P("(a)", "Which animal can hear the lowest frequency?", 1, "Elephant"),
      P("(b)", "A sound with a frequency of 60 000 Hz is produced. Which animals can hear it?", 1, "Rat and bat"),
      P("(c)", "A dog whistle produces a sound of 25 000 Hz. Explain why the dog can hear the whistle but its owner cannot.", 2,
        "M1: 25 000 Hz is within the hearing range of the dog (67 – 45 000 Hz),\nM2: but it is higher than the highest frequency humans can hear (20 000 Hz)."),
      P("(d)(i)", "Animals have stereophonic hearing. What is meant by stereophonic hearing?", 1, "Hearing using both ears."),
      P("(d)(ii)", "State the importance of stereophonic hearing to animals.", 1,
        "To determine the direction of a sound accurately."),
      P("(e)", "Name one device that helps humans to overcome the limitation of hearing and state its use.", 2,
        "M1: Stethoscope / loudspeaker\nM2: To listen to heartbeats / to amplify sound so it is heard from far away"),
    ],
  },
  {
    stem: "Defects of hearing can be caused by damage to different parts of the ear.",
    parts: [
      P("(a)", "Encik Rahman, aged 70, cannot hear clearly because his cochlea is damaged. Suggest two devices that can help him to hear.", 2,
        "M1: Hearing aid\nM2: Cochlear implant"),
      P("(b)(i)", "Ali’s eardrum was punctured by a sharp object. Explain why Ali cannot hear well.", 2,
        "M1: The eardrum cannot receive and vibrate with the sound properly,\nM2: so fewer vibrations are passed to the ossicles and cochlea."),
      P("(b)(ii)", "State how a punctured eardrum can be treated.", 1, "With medicine or surgery"),
      P("(c)", "Suggest two ways to take care of our ears to prevent damage to hearing.", 2,
        "M1: Avoid very loud noise / wear ear plugs in noisy places.\nM2: Do not insert sharp objects into the ear / keep earphone volume low."),
    ],
  },
];

const SETS = [
  {
    key: "eye",
    title: "Science Form 3 — Chapter 1: Stimuli and Responses, Set 1: The Eye, Section B (Structured)",
    description:
      "5 structured questions on the sense of sight: the structure of the eye, the mechanism of sight, " +
      "the blind spot and devices, defects of sight, and stereoscopic and monocular vision.",
    questions: EYE,
  },
  {
    key: "ear",
    title: "Science Form 3 — Chapter 1: Stimuli and Responses, Set 2: The Ear, Section B (Structured)",
    description:
      "5 structured questions on the sense of hearing: the structure of the ear, the mechanism of hearing, " +
      "the Eustachian tube, hearing ranges and stereophonic hearing, and defects of hearing.",
    questions: EAR,
  },
];

if (!figDir) {
  console.error("Usage: node scripts/import-science-f3-c1-structured.mjs <figDir> [--dry-run]");
  process.exit(1);
}

// ---- checks before anything is written --------------------------------------
for (const set of SETS) {
  let total = 0;
  console.log(set.title);
  for (const [i, q] of set.questions.entries()) {
    if (q.image && !fs.existsSync(path.join(figDir, q.image))) throw new Error(`${set.key} B${i + 1}: ${q.image} not in ${figDir}.`);
    const labels = new Set();
    for (const p of q.parts) {
      if (!p.body || !p.scheme || !(p.marks >= 1)) throw new Error(`${set.key} B${i + 1} ${p.label} is incomplete.`);
      if (labels.has(p.label)) throw new Error(`${set.key} B${i + 1} has ${p.label} twice.`);
      labels.add(p.label);
    }
    const marks = q.parts.reduce((t, p) => t + p.marks, 0);
    total += marks;
    console.log(`  B${i + 1}: ${q.parts.length} parts, ${marks} marks${q.image ? `, diagram ${q.image}` : ""}`);
    if (DRY_RUN) for (const p of q.parts) console.log(`      ${p.label} [${p.marks}] ${p.body.split("\n")[0]}`);
  }
  console.log(`  total ${total} marks`);
}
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

for (const set of SETS) {
  const dup = await db.execute({ sql: "SELECT id FROM QuestionSet WHERE title = ?", args: [set.title] });
  if (dup.rows.length) throw new Error(`A set called "${set.title}" already exists - not importing twice.`);
}

const admin = await db.execute("SELECT id FROM User WHERE role = 'ADMIN' ORDER BY createdAt LIMIT 1");
const createdById = admin.rows[0].id;
// Straight after the Section A sets of the same chapter.
const after = await db.execute({
  sql: "SELECT MAX(position) AS p FROM QuestionSet WHERE subject = ? AND title LIKE 'Science Form 3 — Chapter 1:%'",
  args: [SUBJECT],
});
let position = (after.rows[0].p ?? 0) + 1;

const publicDir = path.join(HERE, "..", "public", "questions", PUBLIC_SUBDIR);
fs.mkdirSync(publicDir, { recursive: true });

const statements = [];
const setIds = [];
let clock = Date.now();
for (const set of SETS) {
  const setId = id();
  setIds.push(setId);
  const base = clock;
  clock += 1000;
  statements.push(
    {
      sql: `INSERT INTO QuestionSet (id, title, description, subject, isActive, isReleased, position, paper, createdAt, updatedAt, createdById, bilingual)
            VALUES (?, ?, ?, ?, 1, 0, ?, ?, ?, ?, ?, 0)`,
      args: [setId, set.title, set.description, SUBJECT, position++, PAPER, iso(base), iso(base), createdById],
    },
    {
      sql: "INSERT INTO QuestionSetGrade (id, questionSetId, grade, createdAt) VALUES (?, ?, ?, ?)",
      args: [id(), setId, GRADE, iso(base)],
    }
  );

  let tick = base;
  for (const [i, q] of set.questions.entries()) {
    let diagramUrl = null;
    if (q.image) {
      const name = `${set.key}-b${i + 1}.png`;
      fs.copyFileSync(path.join(figDir, q.image), path.join(publicDir, name));
      diagramUrl = `/questions/${PUBLIC_SUBDIR}/${name}`;
    }
    const stemId = id();
    tick += 1;
    statements.push({
      sql: "INSERT INTO QuestionStem (id, body, diagramUrl, createdAt, updatedAt, questionSetId) VALUES (?, ?, ?, ?, ?, ?)",
      args: [stemId, q.stem, diagramUrl, iso(tick), iso(tick), setId],
    });
    // Parts one millisecond apart, after their stem and before the next one:
    // students see questions in createdAt order.
    for (const p of q.parts) {
      tick += 1;
      statements.push({
        sql: `INSERT INTO Question (id, body, explanation, diagramUrl, type, answerMode, points, isActive, createdAt, updatedAt, questionSetId, createdById, stemId, partLabel)
              VALUES (?, ?, ?, NULL, 'FREE_RESPONSE', 'TEXT', ?, 1, ?, ?, ?, ?, ?, ?)`,
        args: [id(), p.body, p.scheme, p.marks, iso(tick), iso(tick), setId, createdById, stemId, p.label],
      });
    }
  }
}

// All or nothing: one transaction.
await db.batch(statements, "write");
for (const [k, set] of SETS.entries()) {
  const parts = set.questions.reduce((t, q) => t + q.parts.length, 0);
  console.log(`imported ${set.key} set ${setIds[k]}: ${set.questions.length} structured questions, ${parts} parts`);
}
