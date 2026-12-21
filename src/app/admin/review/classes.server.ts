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
 * The classes with answers waiting, for the people `visible` covers (null:
 * every student), ordered as the centres and forms are in master data. One
 * grouped query over the pending answers - the same rows the badge in the bar
 * already counts - rather than one count per class.
 */
export async function pendingClasses(visible: string[] | null): Promise<ReviewClass[]> {
  if (visible !== null && visible.length === 0) return [];
  const inCentres =
    visible === null ? Prisma.empty : Prisma.sql`AND u."centreId" IN (${Prisma.join(visible)})`;
  const rows = await prisma.$queryRaw<
    {
      centreId: string | null;
      centreName: string | null;
      grade: string | null;
      subject: string;
      waiting: number | bigint;
    }[]
  >`
    SELECT u."centreId" AS centreId, c."name" AS centreName, u."grade" AS grade,
           qs."subject" AS subject, COUNT(*) AS waiting
    FROM "Submission" s
    JOIN "User" u ON u."id" = s."studentId"
    JOIN "Question" q ON q."id" = s."questionId"
    JOIN "QuestionSet" qs ON qs."id" = q."questionSetId"
    LEFT JOIN "Centre" c ON c."id" = u."centreId"
    LEFT JOIN "Grade" g ON g."name" = u."grade"
    WHERE s."status" = 'PENDING' AND u."role" = 'STUDENT' ${inCentres}
    GROUP BY u."centreId", c."name", u."grade", qs."subject"
    ORDER BY u."centreId" IS NULL, MIN(c."order"), c."name", u."grade" IS NULL, MIN(g."order"),
             u."grade", qs."subject"`;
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
