import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/prisma";
import { CACHE_TAGS } from "@/lib/cache-tags";

// Grades are admin-managed master data (see /admin/master-data), not a
// fixed list - this reads the current set for use in <select> options and
// server-side validation.
//
// Kept in the data cache: the list changes a few times a year, and the
// master-data actions drop the cached copy whenever it does.
export const getGradeNames = unstable_cache(
  async (): Promise<string[]> => {
    const grades = await prisma.grade.findMany({ orderBy: [{ order: "asc" }, { name: "asc" }] });
    return grades.map((g) => g.name);
  },
  // Bumped when a grade is renamed by migration rather than through the
  // master-data page, so the old list is not served for up to an hour.
  ["grade-names-v2"],
  { tags: [CACHE_TAGS.masterData], revalidate: 3600 }
);
