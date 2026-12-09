import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { dayKey, startOfDay, weekStartKey } from "@/lib/check-in";
import {
  addDaysKey,
  questDaysLeft,
  QUEST_CLAIM_WEEKS,
  suggestedTarget,
  type StudentQuest,
} from "@/lib/class-quests";

type QuestScope = {
  grade: string;
  centreId: string | null;
  subject: string | null;
  weekStart: string;
};

/**
 * The answers that count towards a quest: given during its week, by a student
 * in its class, in its subject if it has one. Right or wrong both count - the
 * quest is about everyone practising, and the scoreboard already rewards being
 * right. Students only, so staff trying a set never move the bar.
 */
export function questAnswersWhere(q: QuestScope): Prisma.SubmissionWhereInput {
  return {
    createdAt: { gte: startOfDay(q.weekStart), lt: startOfDay(addDaysKey(q.weekStart, 7)) },
    student: { role: "STUDENT", grade: q.grade, ...(q.centreId ? { centreId: q.centreId } : {}) },
    ...(q.subject ? { question: { questionSet: { subject: q.subject } } } : {}),
  };
}

/** Answers per student towards a quest, in one grouped query. */
export async function questTally(q: QuestScope): Promise<Map<string, number>> {
  const rows = await prisma.submission.groupBy({
    by: ["studentId"],
    where: questAnswersWhere(q),
    _count: { _all: true },
  });
  return new Map(rows.map((r) => [r.studentId, r._count._all]));
}

function sum(tally: Map<string, number>): number {
  let total = 0;
  for (const n of tally.values()) total += n;
  return total;
}

/**
 * The quests a student's class is on: this week's, plus last week's finished
 * ones they have not claimed yet. Empty for a student with no grade.
 */
export async function getStudentQuests(studentId: string): Promise<StudentQuest[]> {
  const student = await prisma.user.findUnique({
    where: { id: studentId },
    select: { grade: true, centreId: true, subjects: { select: { subject: true } } },
  });
  if (!student?.grade) return [];

  const today = dayKey();
  const thisWeek = weekStartKey(today);
  const oldest = addDaysKey(thisWeek, -7 * QUEST_CLAIM_WEEKS);
  const subjects = student.subjects.map((s) => s.subject);

  const quests = await prisma.classQuest.findMany({
    where: {
      grade: student.grade,
      weekStart: { gte: oldest, lte: thisWeek },
      OR: [{ centreId: null }, ...(student.centreId ? [{ centreId: student.centreId }] : [])],
      AND: [{ OR: [{ subject: null }, { subject: { in: subjects } }] }],
    },
    orderBy: [{ weekStart: "desc" }, { createdAt: "asc" }],
    select: {
      id: true,
      title: true,
      grade: true,
      centreId: true,
      subject: true,
      weekStart: true,
      target: true,
      bonusPoints: true,
      claims: { where: { studentId }, select: { id: true } },
    },
  });

  const shown = await Promise.all(
    quests.map(async (q) => {
      const tally = await questTally(q);
      const classCount = sum(tally);
      const quest: StudentQuest = {
        id: q.id,
        title: q.title,
        subject: q.subject,
        weekStart: q.weekStart,
        target: q.target,
        bonusPoints: q.bonusPoints,
        classCount,
        contributors: tally.size,
        myCount: tally.get(studentId) ?? 0,
        daysLeft: questDaysLeft(q.weekStart, today),
        complete: classCount >= q.target,
        claimed: q.claims.length > 0,
      };
      return quest;
    })
  );

  // A past week's quest is only worth showing while there is something to claim.
  return shown.filter(
    (q) => q.weekStart === thisWeek || (q.complete && !q.claimed && q.myCount > 0 && q.bonusPoints > 0)
  );
}

export type AdminQuest = {
  id: string;
  title: string;
  grade: string;
  centreName: string | null;
  subject: string | null;
  weekStart: string;
  target: number;
  bonusPoints: number;
  classCount: number;
  contributors: number;
  claims: number;
  classSize: number;
  daysLeft: number;
  /** Whether this person may delete it: only quests in their own centres. */
  canDelete: boolean;
};

/** Every quest staff with `visible` centres can see, newest week first. */
export async function getAdminQuests(visible: string[] | null): Promise<AdminQuest[]> {
  const quests = await prisma.classQuest.findMany({
    where: visible === null ? {} : { OR: [{ centreId: null }, { centreId: { in: visible } }] },
    orderBy: [{ weekStart: "desc" }, { createdAt: "desc" }],
    take: 40,
    select: {
      id: true,
      title: true,
      grade: true,
      centreId: true,
      centre: { select: { name: true } },
      subject: true,
      weekStart: true,
      target: true,
      bonusPoints: true,
      _count: { select: { claims: true } },
    },
  });
  const today = dayKey();

  return Promise.all(
    quests.map(async (q) => {
      const [tally, classSize] = await Promise.all([
        questTally(q),
        prisma.user.count({
          where: {
            role: "STUDENT",
            grade: q.grade,
            suspendedAt: null,
            ...(q.centreId ? { centreId: q.centreId } : {}),
            ...(q.subject ? { subjects: { some: { subject: q.subject } } } : {}),
          },
        }),
      ]);
      return {
        id: q.id,
        title: q.title,
        grade: q.grade,
        centreName: q.centre?.name ?? null,
        subject: q.subject,
        weekStart: q.weekStart,
        target: q.target,
        bonusPoints: q.bonusPoints,
        classCount: sum(tally),
        contributors: tally.size,
        claims: q._count.claims,
        classSize,
        daysLeft: questDaysLeft(q.weekStart, today),
        canDelete: visible === null || (q.centreId !== null && visible.includes(q.centreId)),
      };
    })
  );
}

export type ClassActivity = {
  grade: string;
  centreId: string | null;
  centreName: string | null;
  students: number;
  /** Answers in each of the last four full weeks, oldest first. */
  weeks: number[];
  /** Students who answered anything last week. */
  activeLastWeek: number;
  average: number;
  suggested: number;
};

/**
 * How much each class (grade at a centre) has actually been answering in the
 * last four full weeks - what a sensible target is measured against.
 */
export async function getClassActivity(visible: string[] | null): Promise<ClassActivity[]> {
  const thisWeek = weekStartKey();
  const weekStarts = [4, 3, 2, 1].map((n) => addDaysKey(thisWeek, -7 * n));
  const studentWhere: Prisma.UserWhereInput = {
    role: "STUDENT",
    suspendedAt: null,
    grade: { not: null },
    ...(visible === null ? {} : { centreId: { in: visible } }),
  };

  const [students, centres, ...perWeek] = await Promise.all([
    prisma.user.findMany({ where: studentWhere, select: { id: true, grade: true, centreId: true } }),
    prisma.centre.findMany({ select: { id: true, name: true } }),
    ...weekStarts.map((w) =>
      prisma.submission.groupBy({
        by: ["studentId"],
        where: {
          createdAt: { gte: startOfDay(w), lt: startOfDay(addDaysKey(w, 7)) },
          student: studentWhere,
        },
        _count: { _all: true },
      })
    ),
  ]);

  const centreName = new Map(centres.map((c) => [c.id, c.name]));
  const classOf = new Map<string, string>();
  const rows = new Map<string, ClassActivity>();
  for (const s of students) {
    const key = `${s.grade}|${s.centreId ?? ""}`;
    classOf.set(s.id, key);
    const row = rows.get(key) ?? {
      grade: s.grade!,
      centreId: s.centreId,
      centreName: s.centreId ? (centreName.get(s.centreId) ?? null) : null,
      students: 0,
      weeks: [0, 0, 0, 0],
      activeLastWeek: 0,
      average: 0,
      suggested: 0,
    };
    row.students += 1;
    rows.set(key, row);
  }

  perWeek.forEach((week, i) => {
    for (const r of week) {
      const row = rows.get(classOf.get(r.studentId) ?? "");
      if (!row) continue;
      row.weeks[i] += r._count._all;
      if (i === weekStarts.length - 1) row.activeLastWeek += 1;
    }
  });

  for (const row of rows.values()) {
    row.average = Math.round(row.weeks.reduce((a, b) => a + b, 0) / row.weeks.length);
    row.suggested = suggestedTarget(row.average);
  }

  return [...rows.values()].sort(
    (a, b) => a.grade.localeCompare(b.grade) || (a.centreName ?? "").localeCompare(b.centreName ?? "")
  );
}
