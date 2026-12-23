import { put } from "@vercel/blob";
import { prisma } from "@/lib/prisma";

/**
 * Wipes every student's progress and spending back to zero.
 *
 * What goes: submissions, check-ins, admin adjustments, catalogue redemptions
 * and recording exchanges. Those five move together by necessity rather than
 * choice - the
 * points balance is derived from all of them, so clearing what a student
 * earned without clearing what they spent would leave them owing points they
 * can never repay.
 *
 * What stays: accounts, enrolments, question sets, questions, catalogue items,
 * the class recordings themselves - and the study pets, with the clothes and
 * furniture bought for them. Those stay theirs but stop counting as spent,
 * for the reason above. A pet is a companion rather than a score, so nobody
 * loses the pet they raised because the term ended. Its growth is stored on
 * the pet itself rather than worked out from submissions, so clearing the
 * answers does not shrink it.
 */

export type ResetCounts = {
  submissions: number;
  checkIns: number;
  adjustments: number;
  redemptions: number;
  recordingPurchases: number;
};

/** What a reset would destroy right now, without destroying it. */
export async function previewReset(): Promise<ResetCounts> {
  const [submissions, checkIns, adjustments, redemptions, recordingPurchases] = await Promise.all([
    prisma.submission.count(),
    prisma.checkIn.count(),
    prisma.pointAdjustment.count(),
    prisma.redemption.count(),
    prisma.recordingPurchase.count(),
  ]);
  return { submissions, checkIns, adjustments, redemptions, recordingPurchases };
}

/**
 * Writes everything about to be deleted to blob storage as JSON.
 *
 * Deliberately stored outside the database it is protecting: a snapshot living
 * in the same place as the data would be no use if the reason for restoring
 * were that the database itself went wrong.
 */
export async function exportSnapshot(): Promise<string> {
  const [submissions, checkIns, adjustments, redemptions, recordingPurchases, petPurchases, botQuestions, students] =
    await Promise.all([
      prisma.submission.findMany(),
      prisma.checkIn.findMany(),
      prisma.pointAdjustment.findMany(),
      prisma.redemption.findMany(),
      prisma.recordingPurchase.findMany(),
      prisma.petPurchase.findMany(),
      prisma.botQuestion.findMany(),
      // Names and forms, so a restored snapshot is readable without having to
      // cross-reference ids against a database that has since changed.
      //
      // Emails are deliberately left out. The blob store is public-read - the
      // URL is unguessable but not access-controlled - and a file of children's
      // email addresses does not belong there. Id and name are enough to put
      // the marks back against the right student.
      prisma.user.findMany({
        where: { role: "STUDENT" },
        select: { id: true, name: true, grade: true },
      }),
    ]);

  const snapshot = {
    takenAt: new Date().toISOString(),
    reason: "portal reset",
    students,
    submissions,
    checkIns,
    adjustments,
    redemptions,
    recordingPurchases,
    petPurchases,
    botQuestions,
  };

  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const blob = await put(`resets/snapshot-${stamp}.json`, JSON.stringify(snapshot, null, 2), {
    access: "public",
    contentType: "application/json",
  });

  return blob.url;
}

/**
 * Takes the snapshot, then clears everything.
 *
 * The export happens first and a failure aborts the whole thing: losing a term
 * of work because the backup silently did not happen is the one outcome worth
 * refusing outright.
 *
 * Only ever run by hand, from the super-admin Reset page: there is no
 * scheduled reset any more. `scheduledFor` stays for the records of the
 * dated reset that used to exist, and is null for every manual run.
 */
export async function runReset(options: {
  scheduledFor?: Date | null;
  triggeredById?: string | null;
}): Promise<{ counts: ResetCounts; snapshotUrl: string }> {
  const counts = await previewReset();
  const snapshotUrl = await exportSnapshot();

  await prisma.$transaction([
    // Order matters only for readability here; nothing references these rows.
    prisma.submission.deleteMany({}),
    prisma.checkIn.deleteMany({}),
    prisma.pointAdjustment.deleteMany({}),
    prisma.redemption.deleteMany({}),
    prisma.recordingPurchase.deleteMany({}),
    // Snacks are eaten and gone; what was bought to keep is kept, paid off.
    prisma.petPurchase.deleteMany({ where: { keptItem: null } }),
    prisma.petPurchase.updateMany({ data: { cost: 0 } }),
    // The quiz bots' marks go with everything else's.
    prisma.botQuestion.deleteMany({}),
    prisma.portalReset.create({
      data: {
        scheduledFor: options.scheduledFor ?? null,
        triggeredById: options.triggeredById ?? null,
        snapshotUrl,
        submissionsCleared: counts.submissions,
        checkInsCleared: counts.checkIns,
        adjustmentsCleared: counts.adjustments,
        redemptionsCleared: counts.redemptions,
        recordingPurchasesCleared: counts.recordingPurchases,
      },
    }),
  ]);

  return { counts, snapshotUrl };
}

export async function lastReset() {
  return prisma.portalReset.findFirst({ orderBy: { ranAt: "desc" } });
}
