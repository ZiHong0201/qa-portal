import { after } from "next/server";
import { prisma } from "@/lib/prisma";
import { photoDeleteAfter } from "@/lib/answer-photos.server";
import { recordCorrectAnswer } from "@/lib/study-pet.server";

/** A verdict on a written answer, as a marking form or Claude gives it. */
export type Mark = { decision: "APPROVED" | "REJECTED"; points: number; comment: string | null };

/**
 * Gives a waiting answer its first mark. False when someone else marked it
 * meanwhile: it updates only while the answer is still pending, so of two
 * marks racing the second finds nothing to change.
 */
export async function saveFirstMark(
  submission: { id: string; studentId: string },
  mark: Mark,
  reviewerId: string,
  byClaude = false
): Promise<boolean> {
  return (await saveFirstMarks([{ submission, mark }], reviewerId, byClaude)).length === 1;
}

/**
 * The same for several answers at once, saved together or not at all. Returns
 * the ids that were marked; one that someone else marked meanwhile is left
 * as it is and missing from them.
 */
export async function saveFirstMarks(
  marks: { submission: { id: string; studentId: string }; mark: Mark }[],
  reviewerId: string,
  byClaude = false
): Promise<string[]> {
  const markedAt = new Date();
  const updated = await prisma.$transaction([
    ...marks.map(({ submission, mark }) =>
      prisma.submission.updateMany({
        where: { id: submission.id, status: "PENDING" },
        data: {
          status: mark.decision,
          pointsAwarded: mark.points,
          reviewedAt: markedAt,
          reviewerId,
          teacherComment: mark.comment,
          autoMarked: byClaude,
          // Claude's note stays with the answer, out of sight while it is
          // marked, so that an undo brings it back too.
          ...(byClaude ? { autoNote: null } : {}),
          undoneMark: null,
          // Shows the student a "marked" badge until they open their marks.
          markUnseen: true,
        },
      })
    ),
    // Photos of the working are kept for a month after marking, so the
    // student can look back at them with their marks, then deleted by the
    // daily cron (lib/answer-photos.server).
    prisma.submissionPhoto.updateMany({
      where: { submissionId: { in: marks.map((m) => m.submission.id) } },
      data: { deleteAfter: photoDeleteAfter(markedAt) },
    }),
  ]);
  const saved = marks.filter((_, i) => updated[i].count > 0);

  // An approved answer grows the pet on the day it is marked, which is the
  // day the student learns it counted.
  const right = saved.filter((m) => m.mark.decision === "APPROVED");
  if (right.length > 0) {
    after(async () => {
      for (const { submission } of right) await recordCorrectAnswer(submission.studentId);
    });
  }
  return saved.map((m) => m.submission.id);
}

/** "3/4" or "wrong (0/4)", for the activity log and the marking page. */
export function markLabel(decision: string, points: number, max: number): string {
  return decision === "APPROVED" ? `${points}/${max}` : `wrong (0/${max})`;
}
