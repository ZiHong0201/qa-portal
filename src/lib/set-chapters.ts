import { chapterOf } from "@/lib/set-order";
import { chapterTopic } from "@/lib/set-title";

export type ChapterFolder<T> = {
  /** "4|2" for Form 4 Chapter 2; "none" for sets that name no chapter. */
  key: string;
  /** 0 for sets that name no chapter. */
  chapter: number;
  /** "Chapter 2", or "Form 1 · Chapter 2" in another form's folder. */
  label: string;
  /** "Cell Division", from the first set that says it, or "". */
  topic: string;
  sets: T[];
};

/**
 * One folder's sets by chapter, for the computer layout of /admin/sets: every
 * set of a chapter together, whatever its kind and however its title is
 * written. Folders and the sets in them keep the order they come in
 * (inChapterOrder), so sets that name no chapter are last.
 */
export function chapterFolders<T extends { title: string }>(sets: T[], grade: string | null): ChapterFolder<T>[] {
  const here = Number(/\d+/.exec(grade ?? "")?.[0] ?? 0);
  const folders = new Map<string, ChapterFolder<T>>();
  for (const set of sets) {
    const place = chapterOf(set.title, grade);
    const key = place ? `${place.form}|${place.chapter}` : "none";
    let folder = folders.get(key);
    if (!folder) {
      folder = {
        key,
        chapter: place?.chapter ?? 0,
        label: !place
          ? "Other papers"
          : place.form && place.form !== here
            ? `Form ${place.form} · Chapter ${place.chapter}`
            : `Chapter ${place.chapter}`,
        topic: "",
        sets: [],
      };
      folders.set(key, folder);
    }
    if (place && !folder.topic) folder.topic = chapterTopic(set.title) ?? "";
    folder.sets.push(set);
  }
  return [...folders.values()];
}
