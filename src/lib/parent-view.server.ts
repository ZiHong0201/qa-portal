import { prisma } from "@/lib/prisma";
import { getStudentBalance } from "@/lib/points";
import { getCheckInState } from "@/lib/check-in.server";
import { dayKey, weekStartKey } from "@/lib/check-in";

// What a parent sees of each child at /parent. Read-only, and only ever for
// a child linked to the parent asking (see childOf): the same figures the
// student sees on their own home page - sets and questions done in each
// subject they are signed up for, marks, points, check-ins - plus accuracy,
// their latest answers and whether they have verified their account yet.
// No scoreboard rank and no study pet, by the owner's choice.

export type SubjectProgress = {
  subject: string;
  setCount: number;
  setsComplete: number;
  questions: number;
  answered: number;
};

export type RecentAnswer = {
  setId: string;
  setTitle: string;
  subject: string;
  at: Date;
  status: "PENDING" | "CORRECT" | "INCORRECT" | "APPROVED" | "REJECTED";
  pointsAwarded: number;
  points: number;
};

export type ChildProgress = {
  id: string;
  name: string;
  grade: string | null;
  centre: string | null;
  subjects: SubjectProgress[];
  verified: boolean;
  suspension: { reason: string; since: Date } | null;
  setCount: number;
  setsComplete: number;
  marksEarned: number;
  pointsBalance: number;
  /** Percentage of marked answers that were right, or null before any were marked. */
  accuracy: number | null;
  marked: number;
  awaitingMarking: number;
  currentStreak: number;
  longestStreak: number;
  daysThisWeek: number;
  /** Monday to Sunday of this week, Malaysian time: which days they checked in. */
  week: WeekDay[];
  recent: RecentAnswer[];
};

export type WeekDay = { day: string; checkedIn: boolean; today: boolean; future: boolean };

/** This week's seven days, Monday first, marked with the days in `checkedIn`. */
function weekOf(checkedIn: Set<string>): WeekDay[] {
  const today = dayKey();
  const monday = new Date(`${weekStartKey(today)}T00:00:00Z`);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setUTCDate(d.getUTCDate() + i);
    const day = d.toISOString().slice(0, 10);
    return { day, checkedIn: checkedIn.has(day), today: day === today, future: day > today };
  });
}

/** The children linked to this parent, oldest link first. */
export async function childIdsOf(parentId: string): Promise<string[]> {
  const rows = await prisma.parentChild.findMany({
    where: { parentId, student: { role: "STUDENT" } },
    orderBy: { createdAt: "asc" },
    select: { studentId: true },
  });
  return rows.map((r) => r.studentId);
}

/** Whether this student is one of this parent's children. */
export async function isChildOf(parentId: string, studentId: string): Promise<boolean> {
  const row = await prisma.parentChild.findFirst({
    where: { parentId, studentId, student: { role: "STUDENT" } },
    select: { id: true },
  });
  return !!row;
}

const CORRECT = new Set(["CORRECT", "APPROVED"]);
const WRONG = new Set(["INCORRECT", "REJECTED"]);

/** One child's progress. Call only after isChildOf / childIdsOf. */
export async function getChildProgress(studentId: string, recentCount = 10): Promise<ChildProgress | null> {
  const student = await prisma.user.findFirst({
    where: { id: studentId, role: "STUDENT" },
    select: {
      id: true,
      name: true,
      grade: true,
      verifiedAt: true,
      suspendedAt: true,
      suspensionReason: true,
      centre: { select: { name: true } },
      subjects: { select: { subject: true } },
    },
  });
  if (!student) return null;
  const subjectNames = student.subjects.map((s) => s.subject).sort();

  const [sets, statuses, balance, checkIn, longest, week, recent] = await Promise.all([
    // The sets the student can work on now, as on their own home page.
    student.grade && subjectNames.length
      ? prisma.questionSet.findMany({
          where: {
            isActive: true,
            isReleased: true,
            grades: { some: { grade: student.grade } },
            subject: { in: subjectNames },
          },
          select: {
            subject: true,
            questions: {
              where: { isActive: true },
              select: { _count: { select: { submissions: { where: { studentId } } } } },
            },
          },
        })
      : [],
    prisma.submission.groupBy({ by: ["status"], where: { studentId }, _count: { _all: true } }),
    getStudentBalance(studentId),
    getCheckInState(studentId),
    prisma.checkIn.aggregate({ where: { studentId }, _max: { streak: true } }),
    prisma.checkIn.findMany({ where: { studentId, day: { gte: weekStartKey() } }, select: { day: true } }),
    prisma.submission.findMany({
      where: { studentId },
      orderBy: { createdAt: "desc" },
      take: recentCount,
      select: {
        status: true,
        createdAt: true,
        pointsAwarded: true,
        question: { select: { points: true, questionSet: { select: { id: true, title: true, subject: true } } } },
      },
    }),
  ]);

  const bySubject = new Map<string, SubjectProgress>(
    subjectNames.map((subject) => [subject, { subject, setCount: 0, setsComplete: 0, questions: 0, answered: 0 }])
  );
  let setsComplete = 0;
  for (const set of sets) {
    const row = bySubject.get(set.subject);
    if (!row) continue;
    const total = set.questions.length;
    const answered = set.questions.filter((q) => q._count.submissions > 0).length;
    row.setCount += 1;
    row.questions += total;
    row.answered += answered;
    if (total > 0 && answered === total) {
      row.setsComplete += 1;
      setsComplete += 1;
    }
  }

  let right = 0;
  let wrong = 0;
  let pending = 0;
  for (const s of statuses) {
    if (CORRECT.has(s.status)) right += s._count._all;
    else if (WRONG.has(s.status)) wrong += s._count._all;
    else pending += s._count._all;
  }
  const marked = right + wrong;

  return {
    id: student.id,
    name: student.name,
    grade: student.grade,
    centre: student.centre?.name ?? null,
    subjects: Array.from(bySubject.values()),
    verified: !!student.verifiedAt,
    suspension: student.suspendedAt
      ? { reason: student.suspensionReason ?? "", since: student.suspendedAt }
      : null,
    setCount: sets.length,
    setsComplete,
    marksEarned: balance.earned,
    pointsBalance: balance.balance,
    accuracy: marked > 0 ? Math.round((right / marked) * 100) : null,
    marked,
    awaitingMarking: pending,
    currentStreak: checkIn.currentStreak,
    longestStreak: longest._max.streak ?? 0,
    daysThisWeek: week.length,
    week: weekOf(new Set(week.map((w) => w.day))),
    recent: recent.map((r) => ({
      setId: r.question.questionSet.id,
      setTitle: r.question.questionSet.title,
      subject: r.question.questionSet.subject,
      at: r.createdAt,
      status: r.status,
      pointsAwarded: r.pointsAwarded,
      points: r.question.points,
    })),
  };
}
