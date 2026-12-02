// Adds a new Form 2 Science set of 20 bilingual objective questions on
// Chapter 1: Biodiversity, written subtopic by subtopic:
//   Q1-Q10  1.1 Kepelbagaian Organisma / Diversity of Organisms
//   Q11-Q20 1.2 Pengelasan Organisma / Classification of Organisms
//
// The questions follow the existing "Bab 1: Biodiversiti" set: the body is
// the BM line then the English line, numbered statements are "I. BM" then
// "I. EN", and each option is "BM / EN". Options laid out as a table are
// "Column: value | Column: value" (src/lib/table-text.ts), and the
// dichotomous key in Q19 is "cell | cell" rows.
// The set goes in unreleased; a teacher releases it from the set's page.
//
// Usage:
//   node scripts/import-science-f2-c1-subtopics.mjs --dry-run
//   node scripts/import-science-f2-c1-subtopics.mjs
import "dotenv/config";
import crypto from "crypto";
import { createClient } from "@libsql/client";

const DRY_RUN = process.argv.includes("--dry-run");

const SUBJECT = "Science";
const GRADE = "Form 2";
const POINTS = 10;
const TITLE = "Bab 1: Biodiversiti, Latihan Subtopik 1.1 & 1.2 / Chapter 1: Biodiversity, Subtopic Practice 1.1 & 1.2";
const DESCRIPTION =
  "20 soalan objektif dwibahasa: 1.1 Kepelbagaian Organisma (S1-S10) dan 1.2 Pengelasan Organisma (S11-S20). / " +
  "20 bilingual objective questions: 1.1 Diversity of Organisms (Q1-Q10) and 1.2 Classification of Organisms (Q11-Q20).";

/** "BM / EN" for an option. */
const o = (bm, en) => `${bm} / ${en}`;
/** A body: BM line, English line. */
const q = (bm, en) => `${bm}\n${en}`;
/** Numbered statements, each "I. BM" over "I. EN", a blank line between. */
const statements = (...pairs) =>
  pairs.map(([bm, en], i) => `${["I", "II", "III", "IV"][i]}. ${bm}\n${["I", "II", "III", "IV"][i]}. ${en}`).join("\n\n");
const col = (a, b) => (x, y) => `${a}: ${x} | ${b}: ${y}`;

const groupTrait = col("Kumpulan / Group", "Ciri / Characteristic");
const frogBreathing = col("Berudu / Tadpole", "Katak dewasa / Adult frog");
const rootVein = col("Jenis akar / Type of root", "Urat daun / Leaf venation");

// [body, options A-D, answer]
// prettier-ignore
const QUESTIONS = [
  // ---- 1.1 Kepelbagaian Organisma / Diversity of Organisms ----------------
  [q("Malaysia ialah salah sebuah negara megabiodiversiti di dunia. Apakah maksud pernyataan ini?",
     "Malaysia is one of the megadiverse countries in the world. What does this statement mean?"),
    [o("Malaysia mempunyai bilangan penduduk yang ramai", "Malaysia has a large population"),
     o("Malaysia mempunyai bilangan dan jenis spesies organisma yang sangat banyak", "Malaysia has a very large number and variety of species of organisms"),
     o("Malaysia mempunyai kawasan hutan yang paling luas di dunia", "Malaysia has the largest forest area in the world"),
     o("Malaysia hanya mempunyai haiwan dan tumbuhan hutan hujan", "Malaysia only has rainforest animals and plants")], "B"],

  [q("Mengapakah hutan hujan tropika di Malaysia kaya dengan biodiversiti?",
     "Why are the tropical rainforests in Malaysia rich in biodiversity?"),
    [o("Suhu yang rendah dan musim sejuk yang panjang", "Low temperature and long cold seasons"),
     o("Tanah yang kering dan kurang hujan", "Dry soil and little rainfall"),
     o("Iklim panas dan lembap dengan hujan sepanjang tahun", "Hot and humid climate with rainfall all year round"),
     o("Kurang cahaya matahari sepanjang tahun", "Little sunlight throughout the year")], "C"],

  [q("Antara habitat berikut, yang manakah terdapat di Malaysia dan kaya dengan biodiversiti?",
     "Which of the following habitats are found in Malaysia and are rich in biodiversity?") + "\n\n" +
   statements(["Hutan hujan tropika", "Tropical rainforest"], ["Hutan paya bakau", "Mangrove swamp"],
              ["Terumbu karang", "Coral reef"], ["Gurun", "Desert"]),
    [o("I dan II sahaja", "I and II only"), o("I, II dan III sahaja", "I, II and III only"),
     o("II, III dan IV sahaja", "II, III and IV only"), o("I, II, III dan IV", "I, II, III and IV")], "B"],

  [q("Antara berikut, yang manakah menunjukkan kepentingan biodiversiti dalam bidang perubatan?",
     "Which of the following shows the importance of biodiversity in medicine?"),
    [o("Pokok getah menghasilkan susu getah untuk membuat tayar", "Rubber trees produce latex to make tyres"),
     o("Hutan simpan menarik pelancong untuk eko-pelancongan", "Forest reserves attract tourists for eco-tourism"),
     o("Akar pokok mengurangkan hakisan tanah", "Tree roots reduce soil erosion"),
     o("Pokok kemunting cina digunakan untuk menghasilkan ubat kanser", "The periwinkle plant is used to produce cancer medicine")], "D"],

  [q("Hutan paya bakau banyak ditebang untuk membina resort di tepi pantai. Apakah kesan yang paling mungkin berlaku?",
     "Many mangrove swamps are cleared to build seaside resorts. What is the most likely effect?"),
    [o("Pantai lebih mudah terhakis oleh ombak", "The coast is more easily eroded by waves"),
     o("Bilangan spesies ikan di kawasan itu bertambah", "The number of fish species in the area increases"),
     o("Air laut di kawasan itu menjadi lebih jernih", "The seawater in the area becomes clearer"),
     o("Lebih banyak burung berhijrah ke kawasan itu", "More birds migrate to the area")], "A"],

  [q("Antara aktiviti manusia berikut, yang manakah mengancam biodiversiti?",
     "Which of the following human activities threaten biodiversity?") + "\n\n" +
   statements(["Pembalakan yang tidak terkawal", "Uncontrolled logging"], ["Pembakaran terbuka", "Open burning"],
              ["Penanaman semula hutan", "Reforestation"], ["Pemburuan haram", "Illegal hunting"]),
    [o("I dan III sahaja", "I and III only"), o("II dan III sahaja", "II and III only"),
     o("I, II dan IV sahaja", "I, II and IV only"), o("I, II, III dan IV", "I, II, III and IV")], "C"],

  [q("Kawasan hutan yang luas dibersihkan untuk pembangunan. Apakah kesan aktiviti ini terhadap biodiversiti?",
     "A large area of forest is cleared for development. What is the effect of this activity on biodiversity?"),
    [o("Lebih banyak spesies baharu terbentuk", "More new species are formed"),
     o("Banyak spesies kehilangan habitat dan mungkin pupus", "Many species lose their habitats and may become extinct"),
     o("Bilangan haiwan pemangsa bertambah", "The number of predators increases"),
     o("Tumbuhan tumbuh dengan lebih subur", "Plants grow better")], "B"],

  [q("Antara amalan berikut, yang manakah membantu mengekalkan biodiversiti dalam pengurusan hutan?",
     "Which of the following practices helps to maintain biodiversity in forest management?"),
    [o("Menebang semua pokok di sesuatu kawasan sekali gus", "Cutting down all the trees in an area at once"),
     o("Membakar hutan untuk membuka tanah pertanian", "Burning forests to clear land for farming"),
     o("Menanam satu jenis tanaman sahaja di kawasan yang luas", "Planting only one type of crop over a large area"),
     o("Pembalakan terpilih dan penanaman semula pokok", "Selective logging and replanting of trees")], "D"],

  [q("Apakah tujuan sebuah bank biji benih ditubuhkan?",
     "What is the purpose of setting up a seed bank?"),
    [o("Menyimpan biji benih pelbagai spesies tumbuhan supaya tidak pupus", "To store seeds of many plant species so that they do not become extinct"),
     o("Menjual biji benih kepada petani dengan harga murah", "To sell seeds to farmers at low prices"),
     o("Menghasilkan baja daripada biji benih", "To produce fertiliser from seeds"),
     o("Mengurangkan bilangan spesies tumbuhan liar", "To reduce the number of wild plant species")], "A"],

  [q("Bilangan lebah di sesuatu kawasan berkurang dengan banyak akibat penggunaan racun serangga. Apakah kesannya terhadap tumbuhan berbunga di kawasan itu?",
     "The number of bees in an area decreases greatly because of the use of pesticides. What is the effect on the flowering plants in the area?"),
    [o("Tumbuhan berbunga menghasilkan lebih banyak bunga", "Flowering plants produce more flowers"),
     o("Tumbuhan berbunga membesar dengan lebih cepat", "Flowering plants grow faster"),
     o("Pendebungaan berkurang, maka kurang buah dan biji benih dihasilkan", "Pollination decreases, so fewer fruits and seeds are produced"),
     o("Tumbuhan berbunga tidak lagi memerlukan cahaya matahari", "Flowering plants no longer need sunlight")], "C"],

  // ---- 1.2 Pengelasan Organisma / Classification of Organisms -------------
  [q("Mengapakah ahli sains mengelaskan organisma kepada kumpulan-kumpulan?",
     "Why do scientists classify organisms into groups?"),
    [o("Supaya organisma lebih mudah dikaji dan dikenal pasti secara sistematik", "So that organisms are easier to study and identify systematically"),
     o("Supaya organisma tidak pupus", "So that organisms do not become extinct"),
     o("Supaya bilangan organisma bertambah", "So that the number of organisms increases"),
     o("Supaya organisma dapat hidup dalam habitat yang sama", "So that organisms can live in the same habitat")], "A"],

  [q("Antara berikut, yang manakah padanan yang betul antara kumpulan vertebrata dengan cirinya?",
     "Which of the following correctly matches a vertebrate group with its characteristic?"),
    [groupTrait(o("Ikan", "Fish"), o("Bernafas melalui peparu", "Breathes through lungs")),
     groupTrait(o("Reptilia", "Reptile"), o("Badan diliputi bulu pelepah", "Body is covered with feathers")),
     groupTrait(o("Amfibia", "Amphibian"), o("Kulit lembap dan berlendir", "Moist and slimy skin")),
     groupTrait(o("Mamalia", "Mammal"), o("Badan diliputi sisik kering", "Body is covered with dry scales"))], "C"],

  [q("Katak mengalami perubahan bentuk dalam kitar hidupnya. Antara berikut, yang manakah betul tentang organ pernafasan berudu dan katak dewasa?",
     "A frog changes its form during its life cycle. Which of the following is correct about the breathing organs of a tadpole and an adult frog?"),
    [frogBreathing(o("Peparu", "Lungs"), o("Insang", "Gills")),
     frogBreathing(o("Insang", "Gills"), o("Insang dan kulit lembap", "Gills and moist skin")),
     frogBreathing(o("Kulit lembap", "Moist skin"), o("Peparu sahaja", "Lungs only")),
     frogBreathing(o("Insang", "Gills"), o("Peparu dan kulit lembap", "Lungs and moist skin"))], "D"],

  [q("Kelawar boleh terbang dan mempunyai sayap, tetapi dikelaskan sebagai mamalia. Mengapa?",
     "A bat can fly and has wings, but it is classified as a mammal. Why?"),
    [o("Ia bertelur dan mengeram telurnya", "It lays eggs and incubates them"),
     o("Badannya berbulu, ia melahirkan anak dan menyusukan anaknya", "Its body has fur, it gives birth to young and feeds them with milk"),
     o("Ia aktif pada waktu malam", "It is active at night"),
     o("Suhu badannya berubah mengikut suhu persekitaran", "Its body temperature changes with the surrounding temperature")], "B"],

  [q("Antara haiwan berikut, yang manakah mempunyai badan lembut, tidak berkaki dan dilindungi oleh cengkerang?",
     "Which of the following animals has a soft body, has no legs and is protected by a shell?"),
    [o("Cacing tanah", "Earthworm"), o("Labah-labah", "Spider"), o("Ketam", "Crab"), o("Siput", "Snail")], "D"],

  [q("Cacing tanah dan lintah dikelaskan dalam kumpulan yang sama. Apakah ciri sepunya kedua-dua haiwan ini?",
     "Earthworms and leeches are classified in the same group. What characteristic do both animals share?"),
    [o("Badan lembut bersegmen dan tidak berkaki", "Soft segmented body and no legs"),
     o("Mempunyai tiga pasang kaki bersendi", "Has three pairs of jointed legs"),
     o("Mempunyai tulang belakang", "Has a backbone"),
     o("Badan dilindungi oleh cengkerang keras", "Body is protected by a hard shell")], "A"],

  [q("Antara tumbuhan tidak berbunga berikut, yang manakah membiak dengan biji benih?",
     "Which of the following non-flowering plants reproduces by seeds?"),
    [o("Paku-pakis", "Fern"), o("Lumut", "Moss"), o("Pokok pain", "Pine tree"), o("Rumpai laut", "Seaweed")], "C"],

  [q("Antara berikut, yang manakah ciri-ciri paku-pakis?",
     "Which of the following are characteristics of ferns?") + "\n\n" +
   statements(["Membiak dengan spora", "Reproduce by spores"], ["Mempunyai akar, batang dan daun yang sebenar", "Have true roots, stems and leaves"],
              ["Menghasilkan bunga", "Produce flowers"], ["Mempunyai tisu vaskular", "Have vascular tissue"]),
    [o("I dan II sahaja", "I and II only"), o("II dan III sahaja", "II and III only"),
     o("I, II dan IV sahaja", "I, II and IV only"), o("I, II, III dan IV", "I, II, III and IV")], "C"],

  [q("Pokok bunga raya ialah tumbuhan dikotiledon. Antara berikut, yang manakah betul tentang pokok bunga raya?",
     "The hibiscus plant is a dicotyledon. Which of the following is correct about the hibiscus plant?"),
    [rootVein(o("Akar tunjang", "Tap root"), o("Bercabang (jejala)", "Network")),
     rootVein(o("Akar serabut", "Fibrous root"), o("Bercabang (jejala)", "Network")),
     rootVein(o("Akar tunjang", "Tap root"), o("Selari", "Parallel")),
     rootVein(o("Akar serabut", "Fibrous root"), o("Selari", "Parallel"))], "A"],

  [q("Jadual menunjukkan kekunci dikotomi bagi empat haiwan, P, Q, R dan S.",
     "The table shows a dichotomous key for four animals, P, Q, R and S.") + "\n\n" +
   [["Langkah / Step", "Ciri / Characteristic", "Pergi ke / Go to"],
    ["1 (a)", "Mempunyai tulang belakang / Has a backbone", "2"],
    ["1 (b)", "Tidak mempunyai tulang belakang / Has no backbone", "3"],
    ["2 (a)", "Badan diliputi bulu pelepah / Body covered with feathers", "P"],
    ["2 (b)", "Badan tidak diliputi bulu pelepah / Body not covered with feathers", "Q"],
    ["3 (a)", "Mempunyai kaki / Has legs", "R"],
    ["3 (b)", "Tidak mempunyai kaki / Has no legs", "S"]].map((r) => r.join(" | ")).join("\n") + "\n\n" +
   q("Haiwan manakah mewakili S?", "Which animal is S?"),
    [o("Merpati", "Pigeon"), o("Kucing", "Cat"), o("Rama-rama", "Butterfly"), o("Cacing tanah", "Earthworm")], "D"],
];

// ---- checks before anything is written --------------------------------------
if (QUESTIONS.length !== 20) throw new Error(`Expected 20 questions, have ${QUESTIONS.length}.`);
const tally = { A: 0, B: 0, C: 0, D: 0 };
for (const [i, [body, options, answer]] of QUESTIONS.entries()) {
  if (!body || options.length !== 4) throw new Error(`Q${i + 1} needs a body and four options.`);
  if (new Set(options).size !== 4) throw new Error(`Q${i + 1} has two options the same.`);
  if (answer.length !== 1 || !"ABCD".includes(answer)) throw new Error(`Q${i + 1} answer ${answer} is not A-D.`);
  tally[answer]++;
}
console.log(TITLE);
console.log(`  ${QUESTIONS.length} questions, answer spread: ${Object.entries(tally).map(([k, v]) => `${k} ${v}`).join(", ")}`);

if (DRY_RUN) {
  for (const [i, [body, options, answer]] of QUESTIONS.entries()) {
    console.log(`\nQ${i + 1}\n${body}\n${options.map((t, j) => `  ${"ABCD"[j]}. ${t}`).join("\n")}\nanswer: ${answer}`);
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
          VALUES (?, ?, ?, ?, 1, 0, ?, ?, ?, 1)`,
    args: [setId, TITLE, DESCRIPTION, SUBJECT, iso(base), iso(base), createdById],
  },
  {
    sql: `INSERT INTO QuestionSetGrade (id, questionSetId, grade, createdAt) VALUES (?, ?, ?, ?)`,
    args: [id(), setId, GRADE, iso(base)],
  },
];
for (const [i, [body, options, answer]] of QUESTIONS.entries()) {
  const qid = id();
  // One millisecond apart: students see questions in createdAt order.
  const at = iso(base + 1 + i);
  writes.push({
    sql: `INSERT INTO Question (id, body, explanation, diagramUrl, type, points, isActive, createdAt, updatedAt, questionSetId, createdById)
          VALUES (?, ?, NULL, NULL, 'MULTIPLE_CHOICE', ?, 1, ?, ?, ?, ?)`,
    args: [qid, body, POINTS, at, at, setId, createdById],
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
console.log(`imported set ${setId}: ${QUESTIONS.length} questions`);
