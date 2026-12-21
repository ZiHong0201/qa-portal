import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client";

/**
 * A class, for marking: the students of one form at one centre, answering in
 * one subject - "EC · Form 5 · Physics", the same way the timetable and class
 * quests name a class. The centre and form are the student's; the subject is
 * the question set's.
 */
export type ReviewClass = {
  key: string;
  centreId: string | null;
  centreName: string | null;
  grade: string | null;
  subject: string;
  /** Written answers in this class waiting for a mark. */
  waiting: number;
};

/** "EC · Form 5 · Physics", with stand-ins for a student not yet placed. */
export function classLabel(c: {
  centreName: string | null;
  grade: string | null;
  subject: string;
}): string {
  return [c.centreName ?? "No centre", c.grade ?? "No form", c.subject].join(" · ");
}

/** The class's key, as used in the page's ?class= address. */
export function classKey(centreId: string | null, grade: string | null, subject: string): string {
  return [centreId ?? "", grade ?? "", subject].join("~");
}

/**
 * The classes for the marking page's tabs, for the people `visible` covers
 * (null: every student), ordered as the centres and forms are in master data:
 *
 * - every class on the timetable (an active ClassSlot), so the tabs are there
 *   even while nothing waits, with 0 beside them;
 * - and any other class with answers waiting - a student whose form has no
 *   timetable slot yet must not have their answers hidden.
 *
 * One query. The timetable is a handful of rows and the pending answers are
 * the same rows the badge in the bar already counts.
 */
export async function reviewClasses(visible: string[] | null): Promise<ReviewClass[]> {
  if (visible !== null && visible.length === 0) return [];
  const pendingIn =
    visible === null ? Prisma.empty : Prisma.sql`AND u."centreId" IN (${Prisma.join(visible)})`;
  const slotIn =
    visible === null ? Prisma.empty : Prisma.sql`AND cs."centreId" IN (${Prisma.join(visible)})`;
  const rows = await prisma.$queryRaw<
    {
      centreId: string | null;
      centreName: string | null;
      grade: string | null;
      subject: string;
      waiting: number | bigint;
    }[]
  >`
    WITH pending AS (
      SELECT u."centreId" AS centreId, u."grade" AS grade, qs."subject" AS subject,
             COUNT(*) AS waiting
      FROM "Submission" s
      JOIN "User" u ON u."id" = s."studentId"
      JOIN "Question" q ON q."id" = s."questionId"
      JOIN "QuestionSet" qs ON qs."id" = q."questionSetId"
      WHERE s."status" = 'PENDING' AND u."role" = 'STUDENT' ${pendingIn}
      GROUP BY u."centreId", u."grade", qs."subject"
    ),
    classes AS (
      SELECT centreId, grade, subject FROM pending
      UNION
      SELECT cs."centreId", cs."grade", cs."subject" FROM "ClassSlot" cs
      WHERE cs."isActive" = 1 ${slotIn}
    )
    SELECT k.centreId AS centreId, c."name" AS centreName, k.grade AS grade,
           k.subject AS subject, COALESCE(p.waiting, 0) AS waiting
    FROM classes k
    LEFT JOIN pending p
      ON p.centreId IS k.centreId AND p.grade IS k.grade AND p.subject = k.subject
    LEFT JOIN "Centre" c ON c."id" = k.centreId
    LEFT JOIN "Grade" g ON g."name" = k.grade
    ORDER BY k.centreId IS NULL, c."order", c."name", k.grade IS NULL, g."order", k.grade,
             k.subject`;
  return rows.map((r) => ({
    key: classKey(r.centreId, r.grade, r.subject),
    centreId: r.centreId,
    centreName: r.centreName,
    grade: r.grade,
    subject: r.subject,
    waiting: Number(r.waiting),
  }));
}

/** The class a ?class= key names, as a filter on Submission. */
export function classSubmissionWhere(c: ReviewClass): Prisma.SubmissionWhereInput {
  return {
    student: { centreId: c.centreId, grade: c.grade },
    question: { questionSet: { subject: c.subject } },
  };
}
