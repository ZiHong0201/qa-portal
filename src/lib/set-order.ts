import { SET_KINDS, setKind } from "@/lib/set-kind";

// The order sets are listed in, for staff and students alike: chapter 1, then
// 2, and so on, read from the title. Uploads arrive in any order and a new set
// is placed above the others, so the stored position alone left chapter 10
// before chapter 2. Within a chapter, past-year sets come first, then practice
// sets, each by its number; the rest keep the order staff gave them with the
// up and down buttons. Sets that name no chapter come last, in that order too.

export type OrderableSet = { title: string };

type Place = {
  /** 1 for a title that names no chapter. */
  loose: number;
  form: number;
  chapter: number;
  /** The 2 of "Subtopic 1.2", or of "Matematik Tingkatan 2 — 1.2 Jujukan". */
  section: number;
  kind: number;
};

const FORM = /\b(?:form|tingkatan|f)\s*(\d)\b/i;
const CHAPTER = /\b(?:chapter|bab|ch\.?)\s*(\d+)/i;
const CHAPTER_ZH = /第\s*(\d+)\s*[章课]/;
const SUBTOPIC = /\bsubtopic\s+\d+\.(\d+)/i;
const DECIMAL = /(?:^|[—–-]\s*)(\d+)\.(\d+)\s/;

/** `grade` stands in for a title that does not say its form ("Bab 3: Nutrisi"). */
function placeOf(title: string, grade: string | null): Place {
  const form = Number(FORM.exec(title)?.[1] ?? /\d+/.exec(grade ?? "")?.[0] ?? 0);
  const kind = SET_KINDS.indexOf(setKind(title));
  const named = CHAPTER.exec(title) ?? CHAPTER_ZH.exec(title);
  if (named) {
    return { loose: 0, form, chapter: Number(named[1]), section: Number(SUBTOPIC.exec(title)?.[1] ?? 0), kind };
  }
  const decimal = DECIMAL.exec(title);
  if (decimal) return { loose: 0, form, chapter: Number(decimal[1]), section: Number(decimal[2]), kind };
  return { loose: 1, form: 0, chapter: 0, section: 0, kind: 0 };
}

/** The form and chapter a title names, or null for one that names no chapter. */
export function chapterOf(title: string, grade: string | null): { form: number; chapter: number } | null {
  const { loose, form, chapter } = placeOf(title, grade);
  return loose ? null : { form, chapter };
}

const KEYS = ["loose", "form", "chapter", "kind", "section"] as const;

/** Whether the title's own number settles the order: "Past Year Set 2". */
const numbered = (p: Place) => !p.loose && SET_KINDS[p.kind] !== "other";

/** Chapter order. `sets` must come in the stored order, which decides ties. */
export function inChapterOrder<T extends OrderableSet>(
  sets: T[],
  gradeOf: (set: T) => string | null
): T[] {
  return sets
    .map((set) => ({ set, place: placeOf(set.title, gradeOf(set)) }))
    .sort((a, b) => {
      for (const key of KEYS) {
        const diff = a.place[key] - b.place[key];
        if (diff !== 0) return diff;
      }
      return numbered(a.place)
        ? a.set.title.localeCompare(b.set.title, "en", { numeric: true })
        : 0; // Array.sort is stable
    })
    .map(({ set }) => set);
}

/**
 * Whether staff can swap two neighbours in the list. Not across chapters, nor
 * among numbered sets: those are kept in order whatever their position.
 */
export function canSwap(a: OrderableSet | undefined, b: OrderableSet | undefined, grade: string | null): boolean {
  if (!a || !b) return false;
  const [p, q] = [placeOf(a.title, grade), placeOf(b.title, grade)];
  return !numbered(p) && KEYS.every((key) => p[key] === q[key]);
}
