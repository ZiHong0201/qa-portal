import { Prisma } from "@/generated/prisma/client";

// What "a set for this student" and "a new set" mean, once, as SQL: the badges
// (lib/points.ts) and the pop-ups (lib/push.server.ts) must count alike. Both
// expect the set as `s` and the student as `u`.

/** Released, and for the student's form and one of their subjects. */
export const SET_IS_OPEN = Prisma.sql`
  s.isActive = 1 AND s.isReleased = 1
  AND EXISTS (SELECT 1 FROM QuestionSetGrade g WHERE g.questionSetId = s.id AND g.grade = u.grade)
  AND EXISTS (SELECT 1 FROM StudentSubject j WHERE j.studentId = u.id AND j.subject = s.subject)`;

/** Released since the student last looked at their new sets, and not started. 1 or 0, never null. */
export const SET_IS_NEW = Prisma.sql`
  (s.releasedAt IS NOT NULL
  AND julianday(s.releasedAt) > julianday(COALESCE(u.setsSeenAt, u.createdAt))
  AND NOT EXISTS (SELECT 1 FROM Question q JOIN Submission a ON a.questionId = q.id
    WHERE q.questionSetId = s.id AND a.studentId = u.id))`;
