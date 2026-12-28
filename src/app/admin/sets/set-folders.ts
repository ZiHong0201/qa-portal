export type BrowsableSet = {
  id: string;
  title: string;
  subject: string;
  isActive: boolean;
  isReleased: boolean;
  dueAt: Date | null;
  paper: string | null;
  grades: { grade: string }[];
  _count: { questions: number };
  questions: { isActive: boolean; _count: { submissions: number } }[];
};

// Sets arrive sorted by position (see /admin/sets/page.tsx), the order the
// staff gave them. Each folder lists them by chapter (lib/set-order), as the
// students' pages do.

export const NO_GRADE = "No grade assigned";

export const subjectsIn = (sets: BrowsableSet[]) => Array.from(new Set(sets.map((s) => s.subject))).sort();

/** One grade's sets; null for sets with no grade. */
export const setsInFolder = (sets: BrowsableSet[], grade: string | null) =>
  sets.filter((s) => (grade === null ? s.grades.length === 0 : s.grades.some((g) => g.grade === grade)));

/** The grade folders of one subject's sets. `grade` is null for the folder of sets with none. */
export function gradesIn(sets: BrowsableSet[]): { grade: string | null; label: string; count: number }[] {
  const labels = new Set(sets.flatMap((s) => (s.grades.length ? s.grades.map((g) => g.grade) : [NO_GRADE])));
  return Array.from(labels)
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    .map((label) => {
      const grade = label === NO_GRADE ? null : label;
      return { grade, label, count: setsInFolder(sets, grade).length };
    });
}
