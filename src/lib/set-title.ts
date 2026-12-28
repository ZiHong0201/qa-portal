// The parts of an imported set's title, for the phone list in /admin/sets:
// "Biology Form 4 — Chapter 2: Cell Division, Past Year Set 1 (DLP)" is long
// for a phone, and every set of a chapter repeats all of it but the end.
export type SetTitleParts = {
  /** "Biology Form 4", or "" when the title starts at the chapter. */
  course: string;
  /** "Chapter 2", or "Bab 2". */
  chapter: string;
  /** "Cell Division" */
  topic: string;
  /** "Past Year Set 1 (DLP)" */
  name: string;
};

const CHAPTER = /^(?:(.*?)\s+[—–-]\s+)?((?:Chapter|Bab)\s+\d+)\s*:\s*(.+)$/i;
// Topics have commas of their own ("Support, Movement and Growth"), so the
// set's own name starts at the first comma that one of these words follows.
const SET_NAME = /,\s+(?=(?:past[\s-]?years?|practice|exam|trial|set|subtopic|paper|section|bahagian|quiz)\b)/i;

/** Null for a title that names no chapter, or no set within it. */
export function setTitleParts(title: string): SetTitleParts | null {
  const match = CHAPTER.exec(title.trim());
  if (!match) return null;
  const [, course = "", chapter, rest] = match;
  const comma = SET_NAME.exec(rest);
  if (!comma) return null;
  return {
    course,
    chapter,
    topic: rest.slice(0, comma.index),
    name: rest.slice(comma.index + comma[0].length),
  };
}

export type ChapterRun<T> = { key: string; parts: SetTitleParts; sets: T[] };

/**
 * Folds neighbouring sets of one chapter together, leaving the order alone:
 * it is the order students see. `split` keeps apart sets that should not share
 * a fold, e.g. a chapter's past-year sets and its practice sets. A set that
 * is on its own comes back unfolded.
 */
export function chapterRuns<T extends { title: string }>(
  sets: T[],
  split: (set: T) => string = () => ""
): (ChapterRun<T> | { set: T; parts: SetTitleParts | null })[] {
  const runs: { key: string | null; parts: SetTitleParts | null; sets: T[] }[] = [];
  for (const set of sets) {
    const parts = setTitleParts(set.title);
    const key = parts && [parts.course, parts.chapter, parts.topic, split(set)].join("|").toLowerCase();
    const last = runs.at(-1);
    if (key !== null && last?.key === key) last.sets.push(set);
    else runs.push({ key, parts, sets: [set] });
  }
  return runs.map(({ key, parts, sets }) =>
    key !== null && parts && sets.length > 1 ? { key, parts, sets } : { set: sets[0], parts }
  );
}

export type ChapterGroup<T> = { key: string; parts: SetTitleParts; sets: T[] };

/**
 * A student's list by chapter: every set of a chapter in one group, wherever
 * it stands in the list, so its past-year and practice sets sit together.
 * Groups and the sets in them keep the teacher's order. A chapter with one
 * set, or a title that names no chapter, is a set on its own.
 */
export function chapterGroups<T extends { title: string }>(
  sets: T[]
): (ChapterGroup<T> | { set: T; parts: SetTitleParts | null })[] {
  const groups = new Map<string, { parts: SetTitleParts | null; sets: T[] }>();
  for (const [i, set] of sets.entries()) {
    const parts = setTitleParts(set.title);
    const key = parts
      ? [parts.course, parts.chapter, parts.topic].join("|").toLowerCase()
      : `set ${i}`;
    const group = groups.get(key);
    if (group) group.sets.push(set);
    else groups.set(key, { parts, sets: [set] });
  }
  return Array.from(groups, ([key, { parts, sets }]) =>
    parts && sets.length > 1 ? { key, parts, sets } : { set: sets[0], parts }
  );
}

/** "Chapter 2", or "Physics Form 4 · Chapter 2" in another course's list. */
export function chapterLabel(parts: SetTitleParts, subject: string, grade: string | null): string {
  const here = `${subject} ${grade ?? ""}`.trim().toLowerCase();
  return parts.course && parts.course.toLowerCase() !== here
    ? `${parts.course} · ${parts.chapter}`
    : parts.chapter;
}

const COURSE = /^.*?\b(?:form|tingkatan)\s*\d\s+[—–-]\s+/i;

/** "Cell Division", also from a title that stops there: "Biology Form 4 — Chapter 6: Cell Division". */
export function chapterTopic(title: string): string | null {
  return setTitleParts(title)?.topic ?? CHAPTER.exec(title.trim())?.[3] ?? null;
}

/** What to call a set listed under its chapter: "Past Year Set 1 (DLP)", or as much of the title as is its own. */
export function nameInChapter(title: string): string {
  return setTitleParts(title)?.name ?? CHAPTER.exec(title.trim())?.[3] ?? title.replace(COURSE, "");
}
