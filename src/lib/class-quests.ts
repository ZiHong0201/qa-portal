// Pure class-quest rules and day maths. No Prisma, so client components can
// import the types and limits. Queries live in class-quests.server.ts.

import { dayKey, weekStartKey } from "@/lib/check-in";

export const QUEST_TITLE_MAX_LENGTH = 80;
export const QUEST_MAX_TARGET = 100_000;
export const QUEST_MAX_BONUS = 1_000;

// A finished quest stays on the student's home page, claimable, for the week
// after its own - so a class that gets there on Sunday night can still claim
// on Monday.
export const QUEST_CLAIM_WEEKS = 1;

/** `day` moved by `n` days, as a day key. */
export function addDaysKey(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** The Monday a quest week starts on: this week's, or next week's. */
export function questWeekStart(which: "this" | "next", today: string = dayKey()): string {
  const monday = weekStartKey(today);
  return which === "next" ? addDaysKey(monday, 7) : monday;
}

/** Whole days left in the quest's week, today included: 7 on Monday, 1 on Sunday, 0 once it is over. */
export function questDaysLeft(weekStart: string, today: string = dayKey()): number {
  const end = addDaysKey(weekStart, 7);
  if (today < weekStart) return 7;
  if (today >= end) return 0;
  const ms = new Date(`${end}T00:00:00Z`).getTime() - new Date(`${today}T00:00:00Z`).getTime();
  return Math.round(ms / 86_400_000);
}

/**
 * A starting target for a class: a fifth above what it has been doing in an
 * ordinary week lately, rounded to a tidy number - a stretch, not a wall.
 * Classes with no history yet get a small one to begin with.
 */
export function suggestedTarget(weeklyAverage: number): number {
  if (weeklyAverage <= 0) return 50;
  const raw = weeklyAverage * 1.2;
  const step = raw >= 500 ? 50 : 10;
  return Math.max(step, Math.round(raw / step) * step);
}

export type StudentQuest = {
  id: string;
  title: string;
  subject: string | null;
  weekStart: string;
  target: number;
  bonusPoints: number;
  /** Answers the whole class has given towards it. */
  classCount: number;
  /** Students who have answered at least one of those. */
  contributors: number;
  /** This student's own share. */
  myCount: number;
  daysLeft: number;
  complete: boolean;
  claimed: boolean;
};
