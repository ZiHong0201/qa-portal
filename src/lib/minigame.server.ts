import { prisma } from "@/lib/prisma";
import { dayKey, startOfDay } from "@/lib/check-in";
import { MINIGAME_ENABLED_KEY, minigameSwitchedOn } from "@/lib/minigame";

/** Whether students can see and play the daily game. Off until the super admin turns it on. */
export async function isMinigameEnabled(): Promise<boolean> {
  const row = await prisma.portalSetting.findUnique({ where: { key: MINIGAME_ENABLED_KEY } });
  return minigameSwitchedOn(row?.value);
}

export async function setMinigameEnabled(enabled: boolean): Promise<void> {
  const value = enabled ? "true" : "false";
  await prisma.portalSetting.upsert({
    where: { key: MINIGAME_ENABLED_KEY },
    create: { key: MINIGAME_ENABLED_KEY, value },
    update: { value },
  });
}

/**
 * Questions the student has answered today, Malaysian time: question-set
 * answers plus quiz-bot answers. Both lookups use the student's own index,
 * so they read that student's rows and no one else's.
 */
export async function answeredToday(studentId: string, now: Date = new Date()): Promise<number> {
  const today = dayKey(now);
  const since = startOfDay(today);
  const [sets, bots] = await Promise.all([
    prisma.submission.count({ where: { studentId, createdAt: { gte: since } } }),
    prisma.botQuestion.count({ where: { studentId, day: today, answeredAt: { not: null } } }),
  ]);
  return sets + bots;
}

/** Today's play, if there is one. */
export function playToday(studentId: string, now: Date = new Date()) {
  return prisma.minigamePlay.findUnique({
    where: { studentId_day: { studentId, day: dayKey(now) } },
    select: { id: true, score: true, startedAt: true, finishedAt: true },
  });
}

/** The student's best finished score, or null before their first. */
export async function bestScore(studentId: string): Promise<number | null> {
  const best = await prisma.minigamePlay.aggregate({
    where: { studentId, score: { not: null } },
    _max: { score: true },
  });
  return best._max.score;
}
