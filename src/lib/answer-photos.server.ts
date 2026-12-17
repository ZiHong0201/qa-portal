import { del } from "@vercel/blob";
import { prisma } from "@/lib/prisma";
import { ANSWER_PHOTO_RETENTION_DAYS } from "@/lib/answer-photos";

const BATCH = 500;
/** Enough for ~50,000 photos a day while staying well inside the cron's time. */
const MAX_BATCHES = 100;

/** When a photo on an answer marked now may be deleted. */
export function photoDeleteAfter(markedAt = new Date()): Date {
  return new Date(markedAt.getTime() + ANSWER_PHOTO_RETENTION_DAYS * 24 * 60 * 60 * 1000);
}

/**
 * Deletes answer photos whose month after marking is up, and photos whose
 * answer was deleted (cleared by a teacher, or the yearly reset): the blob
 * first, then the row. Both lookups are indexed, so only the photos due are
 * read, never the whole table.
 */
export async function deleteExpiredAnswerPhotos(now = new Date()): Promise<number> {
  let deleted = 0;
  for (let i = 0; i < MAX_BATCHES; i++) {
    const due = await prisma.submissionPhoto.findMany({
      where: { OR: [{ deleteAfter: { lte: now } }, { submissionId: null }] },
      select: { id: true, url: true },
      take: BATCH,
    });
    if (due.length === 0) break;
    // A blob already gone is fine; anything else stops the run so the rows
    // stay and the next day's run tries again.
    await del(due.map((p) => p.url));
    await prisma.submissionPhoto.deleteMany({ where: { id: { in: due.map((p) => p.id) } } });
    deleted += due.length;
    if (due.length < BATCH) break;
  }
  return deleted;
}
