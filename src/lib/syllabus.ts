// KSSM chapter lists the quiz bots let a student revise from, by subject and
// form. Fixed here rather than read from question sets: sets are named
// however their author liked (subtopics, exam papers, "F4 C1"...), and many
// chapters have no released set yet, but a student may still want to revise
// one. Malay first, as the textbooks print it.

export type SyllabusChapter = { number: number; ms: string; en: string };

export const SYLLABUS: Record<string, Record<string, SyllabusChapter[]>> = {
  Science: {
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
};

/**
 * The forms a student may revise from: their own and the earlier ones of the
 * same stage. Lower secondary (Form 1-3) builds on itself, as does upper
 * secondary (Form 4-5), but Form 4 starts afresh - its Physics is not the
 * lower forms' Science - so it goes back no further than itself.
 */
const REVISABLE_FORMS: Record<string, string[]> = {
  "Form 1": ["Form 1"],
  "Form 2": ["Form 2", "Form 1"],
  "Form 3": ["Form 3", "Form 2", "Form 1"],
  "Form 4": ["Form 4"],
  "Form 5": ["Form 5", "Form 4"],
};

export function revisableForms(grade: string): string[] {
  return REVISABLE_FORMS[grade] ?? [grade];
}

/** A chapter a student can pick, keyed so it survives a page link: "Form 2|5". */
export type ChapterOption = { key: string; form: string; number: number; ms: string; en: string };

export function chapterKey(form: string, number: number): string {
  return `${form}|${number}`;
}

/** The chapters a student in this grade may pick for this subject, own form first. */
export function chapterOptions(subject: string, grade: string): ChapterOption[] {
  const bySubject = SYLLABUS[subject] ?? {};
  return revisableForms(grade).flatMap((form) =>
    (bySubject[form] ?? []).map((c) => ({ key: chapterKey(form, c.number), form, ...c }))
  );
}

/** The chapter behind a key, if this student may pick it; null otherwise. */
export function chapterFor(subject: string, grade: string, key: string | null | undefined): ChapterOption | null {
  if (!key) return null;
  return chapterOptions(subject, grade).find((c) => c.key === key) ?? null;
}
