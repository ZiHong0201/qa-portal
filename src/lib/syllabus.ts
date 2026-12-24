// KSSM chapter lists the quiz bots let a student revise from, by subject and
// form. Fixed here rather than read from question sets: sets are named
// however their author liked (subtopics, exam papers, "F4 C1"...), and many
// chapters have no released set yet, but a student may still want to revise
// one. Malay first, as the textbooks print it.

export type SyllabusChapter = { number: number; ms: string; en: string };

export const SYLLABUS: Record<string, Record<string, SyllabusChapter[]>> = {
  Science: {
    // The new curriculum (Kurikulum Persekolahan 2027), which starts with Form 1
    // in 2027. The KSSM list below it stays for Forms 2-3, who learnt from it.
    "Form 1 KP2027": [
      { number: 1, ms: "Pengenalan Sains", en: "Introduction to Science" },
      { number: 2, ms: "Sel dan Organisasi Organisma", en: "Cells and Organisation of Organisms" },
      { number: 3, ms: "Sistem Pembiakan Manusia", en: "Human Reproductive System" },
      { number: 4, ms: "Biodiversiti dan Ekosistem", en: "Biodiversity and Ecosystem" },
      { number: 5, ms: "Jirim", en: "Matter" },
      { number: 6, ms: "Air dan Larutan", en: "Water and Solutions" },
      { number: 7, ms: "Udara", en: "Air" },
      { number: 8, ms: "Cahaya", en: "Light" },
      { number: 9, ms: "Gelombang Bunyi", en: "Sound Waves" },
      { number: 10, ms: "Proses dan Sumber Bumi", en: "Earth's Processes and Resources" },
    ],
    "Form 1": [
      { number: 1, ms: "Pengenalan kepada Penyiasatan Saintifik", en: "Introduction to Scientific Investigation" },
      { number: 2, ms: "Sel sebagai Unit Asas Kehidupan", en: "Cell as the Basic Unit of Life" },
      { number: 3, ms: "Koordinasi dan Gerak Balas", en: "Coordination and Response" },
      { number: 4, ms: "Pembiakan", en: "Reproduction" },
      { number: 5, ms: "Jirim", en: "Matter" },
      { number: 6, ms: "Jadual Berkala", en: "The Periodic Table" },
      { number: 7, ms: "Udara", en: "Air" },
      { number: 8, ms: "Cahaya dan Optik", en: "Light and Optics" },
      { number: 9, ms: "Bumi", en: "The Earth" },
    ],
    "Form 2": [
      { number: 1, ms: "Biodiversiti", en: "Biodiversity" },
      { number: 2, ms: "Ekosistem", en: "Ecosystem" },
      { number: 3, ms: "Nutrisi", en: "Nutrition" },
      { number: 4, ms: "Kesihatan Manusia", en: "Human Health" },
      { number: 5, ms: "Air dan Larutan", en: "Water and Solution" },
      { number: 6, ms: "Asid dan Alkali", en: "Acid and Alkali" },
      { number: 7, ms: "Keelektrikan dan Kemagnetan", en: "Electricity and Magnetism" },
      { number: 8, ms: "Daya dan Gerakan", en: "Force and Motion" },
      { number: 9, ms: "Haba", en: "Heat" },
      { number: 10, ms: "Gelombang Bunyi", en: "Sound Waves" },
      { number: 11, ms: "Bintang dan Galaksi dalam Alam Semesta", en: "Stars and Galaxies in the Universe" },
      { number: 12, ms: "Sistem Suria", en: "Solar System" },
      { number: 13, ms: "Meteoroid, Asteroid, Komet", en: "Meteoroids, Asteroids and Comets" },
    ],
    "Form 3": [
      { number: 1, ms: "Rangsangan dan Gerak Balas", en: "Stimuli and Responses" },
      { number: 2, ms: "Respirasi", en: "Respiration" },
      { number: 3, ms: "Pengangkutan", en: "Transportation" },
      { number: 4, ms: "Kereaktifan Logam", en: "Reactivity of Metals" },
      { number: 5, ms: "Termokimia", en: "Thermochemistry" },
      { number: 6, ms: "Elektrik dan Kemagnetan", en: "Electricity and Magnetism" },
      { number: 7, ms: "Tenaga dan Kuasa", en: "Energy and Power" },
      { number: 8, ms: "Keradioaktifan", en: "Radioactivity" },
      { number: 9, ms: "Cuaca Angkasa Lepas", en: "Space Weather" },
      { number: 10, ms: "Penerokaan Angkasa Lepas", en: "Space Exploration" },
    ],
    "Form 4": [
      { number: 1, ms: "Langkah Keselamatan di dalam Makmal", en: "Safety Measures in the Laboratory" },
      { number: 2, ms: "Bantuan Kecemasan", en: "Emergency Help" },
      { number: 3, ms: "Teknik Mengukur Parameter Kesihatan Badan", en: "Techniques of Measuring the Parameters of Body Health" },
      { number: 4, ms: "Teknologi Hijau untuk Kelestarian Alam Sekitar", en: "Green Technology for Environmental Sustainability" },
      { number: 5, ms: "Genetik", en: "Genetics" },
      { number: 6, ms: "Sokongan, Pergerakan dan Pertumbuhan", en: "Support, Movement and Growth" },
      { number: 7, ms: "Koordinasi Badan", en: "Body Coordination" },
      { number: 8, ms: "Unsur dan Bahan", en: "Elements and Substances" },
      { number: 9, ms: "Bahan Kimia dalam Industri", en: "Chemicals in Industry" },
      { number: 10, ms: "Bahan Kimia dalam Perubatan dan Kesihatan", en: "Chemicals in Medicine and Health" },
      { number: 11, ms: "Daya dan Gerakan", en: "Force and Motion" },
      { number: 12, ms: "Tenaga Nuklear", en: "Nuclear Energy" },
    ],
    "Form 5": [
      { number: 1, ms: "Mikroorganisma", en: "Microorganisms" },
      { number: 2, ms: "Nutrisi dan Teknologi Makanan", en: "Nutrition and Food Technology" },
      { number: 3, ms: "Kelestarian Alam Sekitar", en: "Sustainability of the Environment" },
      { number: 4, ms: "Kadar Tindak Balas", en: "Rate of Reaction" },
      { number: 5, ms: "Sebatian Karbon", en: "Carbon Compounds" },
      { number: 6, ms: "Elektrokimia", en: "Electrochemistry" },
      { number: 7, ms: "Cahaya dan Optik", en: "Light and Optics" },
      { number: 8, ms: "Daya dan Tekanan", en: "Force and Pressure" },
      { number: 9, ms: "Teknologi Angkasa Lepas", en: "Space Technology" },
    ],
  },
  Physics: {
    "Form 4": [
      { number: 1, ms: "Pengukuran", en: "Measurement" },
      { number: 2, ms: "Daya dan Gerakan I", en: "Force and Motion I" },
      { number: 3, ms: "Kegravitian", en: "Gravitation" },
      { number: 4, ms: "Haba", en: "Heat" },
      { number: 5, ms: "Gelombang", en: "Waves" },
      { number: 6, ms: "Cahaya dan Optik", en: "Light and Optics" },
    ],
    "Form 5": [
      { number: 1, ms: "Daya dan Gerakan II", en: "Force and Motion II" },
      { number: 2, ms: "Tekanan", en: "Pressure" },
      { number: 3, ms: "Elektrik", en: "Electricity" },
      { number: 4, ms: "Keelektromagnetan", en: "Electromagnetism" },
      { number: 5, ms: "Elektronik", en: "Electronics" },
      { number: 6, ms: "Fizik Nuklear", en: "Nuclear Physics" },
      { number: 7, ms: "Fizik Kuantum", en: "Quantum Physics" },
    ],
  },
  Chemistry: {
    "Form 4": [
      { number: 1, ms: "Pengenalan kepada Kimia", en: "Introduction to Chemistry" },
      { number: 2, ms: "Jirim dan Struktur Atom", en: "Matter and the Atomic Structure" },
      { number: 3, ms: "Konsep Mol, Formula dan Persamaan Kimia", en: "The Mole Concept, Chemical Formula and Equation" },
      { number: 4, ms: "Jadual Berkala Unsur", en: "The Periodic Table of Elements" },
      { number: 5, ms: "Ikatan Kimia", en: "Chemical Bond" },
      { number: 6, ms: "Asid, Bes dan Garam", en: "Acid, Base and Salt" },
      { number: 7, ms: "Kadar Tindak Balas", en: "Rate of Reaction" },
      { number: 8, ms: "Bahan Buatan dalam Industri", en: "Manufactured Substances in Industry" },
    ],
    "Form 5": [
      { number: 1, ms: "Keseimbangan Redoks", en: "Redox Equilibrium" },
      { number: 2, ms: "Sebatian Karbon", en: "Carbon Compound" },
      { number: 3, ms: "Termokimia", en: "Thermochemistry" },
      { number: 4, ms: "Polimer", en: "Polymer" },
      { number: 5, ms: "Kimia Konsumer dan Industri", en: "Consumer and Industrial Chemistry" },
    ],
  },
  Biology: {
    "Form 4": [
      { number: 1, ms: "Pengenalan kepada Biologi dan Peraturan Makmal", en: "Introduction to Biology and Laboratory Rules" },
      { number: 2, ms: "Biologi Sel dan Organisasi Sel", en: "Cell Biology and Cell Organisation" },
      { number: 3, ms: "Pergerakan Bahan Merentasi Membran Plasma", en: "Movement of Substances across a Plasma Membrane" },
      { number: 4, ms: "Komposisi Kimia dalam Sel", en: "Chemical Composition in a Cell" },
      { number: 5, ms: "Metabolisme dan Enzim", en: "Metabolism and Enzymes" },
      { number: 6, ms: "Pembahagian Sel", en: "Cell Division" },
      { number: 7, ms: "Respirasi Sel", en: "Cellular Respiration" },
      { number: 8, ms: "Sistem Respirasi pada Manusia dan Haiwan", en: "Respiratory Systems in Humans and Animals" },
      { number: 9, ms: "Nutrisi dan Sistem Pencernaan Manusia", en: "Nutrition and the Human Digestive System" },
      { number: 10, ms: "Pengangkutan dalam Manusia dan Haiwan", en: "Transport in Humans and Animals" },
      { number: 11, ms: "Keimunan Badan Manusia", en: "Immunity in Humans" },
      { number: 12, ms: "Koordinasi dan Gerak Balas pada Manusia", en: "Coordination and Response in Humans" },
      { number: 13, ms: "Homeostasis dan Sistem Urinari Manusia", en: "Homeostasis and the Human Urinary System" },
      { number: 14, ms: "Sokongan dan Gerakan pada Manusia dan Haiwan", en: "Support and Movement in Humans and Animals" },
      {
        number: 15,
        ms: "Pembiakan Seks, Perkembangan dan Pertumbuhan pada Manusia dan Haiwan",
        en: "Sexual Reproduction, Development and Growth in Humans and Animals",
      },
    ],
    "Form 5": [
      { number: 1, ms: "Organisasi Tisu Tumbuhan dan Pertumbuhan", en: "Organisation of Plant Tissues and Growth" },
      { number: 2, ms: "Struktur dan Fungsi Daun", en: "Leaf Structure and Function" },
      { number: 3, ms: "Nutrisi dalam Tumbuhan", en: "Nutrition in Plants" },
      { number: 4, ms: "Pengangkutan dalam Tumbuhan", en: "Transport in Plants" },
      { number: 5, ms: "Gerak Balas dalam Tumbuhan", en: "Response in Plants" },
      { number: 6, ms: "Pembiakan Seks dalam Tumbuhan Berbunga", en: "Sexual Reproduction in Flowering Plants" },
      { number: 7, ms: "Penyesuaian Tumbuhan pada Habitat Berlainan", en: "Adaptations of Plants in Different Habitats" },
      { number: 8, ms: "Biodiversiti", en: "Biodiversity" },
      { number: 9, ms: "Ekosistem", en: "Ecosystem" },
      { number: 10, ms: "Kelestarian Alam Sekitar", en: "Environmental Sustainability" },
      { number: 11, ms: "Pewarisan", en: "Inheritance" },
      { number: 12, ms: "Variasi", en: "Variation" },
      { number: 13, ms: "Teknologi Genetik", en: "Genetic Technology" },
    ],
  },
};

/**
 * The forms a student may revise from: their own and the earlier ones of the
 * same stage. Lower secondary (Form 1-3) builds on itself, as does upper
 * secondary (Form 4-5), but Form 4 starts afresh - its Physics is not the
 * lower forms' Science - so it goes back no further than itself.
 *
 * Form 1 follows the 2027 curriculum from 2027. Form 2 joins it in 2028 and
 * Form 3 in 2029: change their "Form 1" to "Form 1 KP2027" then.
 */
const REVISABLE_FORMS: Record<string, string[]> = {
  "Form 1": ["Form 1 KP2027"],
  "Form 2": ["Form 2", "Form 1"],
  "Form 3": ["Form 3", "Form 2", "Form 1"],
  "Form 4": ["Form 4"],
  "Form 5": ["Form 5", "Form 4"],
};

export function revisableForms(grade: string): string[] {
  return REVISABLE_FORMS[grade] ?? [grade];
}

/** A chapter a student can pick, keyed so it survives a page link: "Form 2|5", "Form 1 KP2027|5". */
export type ChapterOption = { key: string; form: string; number: number; ms: string; en: string };

export function chapterKey(form: string, number: number): string {
  return `${form}|${number}`;
}

/** The chapters a student in this grade may pick for this subject, own form first. */
export function chapterOptions(subject: string, grade: string): ChapterOption[] {
  const bySubject = SYLLABUS[subject] ?? {};
  return revisableForms(grade).flatMap((form) =>
    (bySubject[form] ?? []).map((c) => ({
      key: chapterKey(form, c.number),
      // Shown to students, who only ever see one Form 1 list.
      form: form.replace(" KP2027", ""),
      ...c,
    }))
  );
}

/** The chapter behind a key, if this student may pick it; null otherwise. */
export function chapterFor(subject: string, grade: string, key: string | null | undefined): ChapterOption | null {
  if (!key) return null;
  return chapterOptions(subject, grade).find((c) => c.key === key) ?? null;
}
