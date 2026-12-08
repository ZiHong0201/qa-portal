import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";

/**
 * Which past papers a student may open: released, tagged with their grade,
 * and in one of their subjects - the same rule as question sets. Null when
 * the student has no grade or subjects yet, and so sees none.
 */
export async function studentPaperScope(userId: string) {
  const student = await prisma.user.findUnique({
    where: { id: userId },
    select: { grade: true, subjects: { select: { subject: true } } },
  });
  const subjects = student?.subjects.map((s) => s.subject) ?? [];
  if (!student?.grade || subjects.length === 0) return null;
  const where: Prisma.PastPaperWhereInput = {
    released: true,
    grades: { some: { grade: student.grade } },
    subject: { in: subjects },
  };
  return { grade: student.grade, subjects, where };
}

/**
 * The token for the papers' own Blob store.
 *
 * Papers live in a separate, PRIVATE store from the portal's images: the
 * images' store is public, and a store's access cannot be changed once it is
 * made. Every Blob call for a paper passes this token explicitly, so it never
 * falls back to BLOB_READ_WRITE_TOKEN and lands in the public store.
 */
export function papersBlobToken(): string {
  const token = process.env.PAPERS_READ_WRITE_TOKEN;
  if (!token) throw new Error("PAPERS_READ_WRITE_TOKEN is not set: the past paper store is not connected.");
  return token;
}
