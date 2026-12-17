"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { isSuspended, suspendedError } from "@/lib/suspension";
import { getUiLang } from "@/lib/i18n.server";
import { dayKey } from "@/lib/check-in";
import { ANSWERS_TO_UNLOCK, MAX_SCORE_PER_SECOND } from "@/lib/minigame";
import { answeredToday, isMinigameEnabled, playToday, setMinigameEnabled } from "@/lib/minigame.server";
import { requireSuperAdmin } from "@/lib/permissions";
import { logActivity } from "@/lib/activity.server";
import { minigameText } from "@/lib/text/minigame";

export type MinigameActionResult = { ok: true } | { ok: false; error: string };

async function requireStudent(): Promise<{ error: string } | { studentId: string; t: (typeof minigameText)["en"] }> {
  const lang = await getUiLang();
  const t = minigameText[lang];
  const session = await auth();
  if (!session || session.user.role !== "STUDENT") return { error: t.mustBeStudent };
  if (await isSuspended(session.user.id)) return { error: suspendedError(lang) };
  if (!(await isMinigameEnabled())) return { error: t.closed };
  return { studentId: session.user.id, t };
}

/**
 * Uses up today's game. Called when the student presses Start, so leaving
 * mid-game or reloading does not give a second try.
 *
 * The unique index on (studentId, day) refuses a second row, even for two
 * tabs pressing Start at the same moment.
 */
export async function startMinigame(): Promise<MinigameActionResult> {
  const guard = await requireStudent();
  if ("error" in guard) return { ok: false, error: guard.error };
  const { studentId, t } = guard;

  if ((await answeredToday(studentId)) < ANSWERS_TO_UNLOCK) return { ok: false, error: t.notUnlocked };

  try {
    await prisma.minigamePlay.create({ data: { studentId, day: dayKey() } });
  } catch (error) {
    if (isDuplicate(error)) return { ok: false, error: t.alreadyPlayed };
    throw error;
  }
  return { ok: true };
}

// Through the libsql adapter a unique violation arrives as P2039 with
// SQLite's own message rather than P2002 - see isDuplicateSubmission() in
// actions/submissions.ts.
function isDuplicate(error: unknown): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) return false;
  if (error.code === "P2002") return true;
  return error.code === "P2039" && /UNIQUE constraint failed/i.test(error.message);
}

// The switch is the same for every centre, so it is the super admin's.
export async function switchMinigame(enabled: boolean) {
  const session = await requireSuperAdmin();
  await setMinigameEnabled(enabled);
  await logActivity(session, "minigame.switch", enabled ? "Turned the daily game on" : "Turned the daily game off");
  // The menu link sits on every student page.
  revalidatePath("/dashboard", "layout");
  revalidatePath("/admin/master-data");
}

/** Records the score of today's game. Once only. */
export async function finishMinigame(score: number): Promise<MinigameActionResult> {
  const guard = await requireStudent();
  if ("error" in guard) return { ok: false, error: guard.error };
  const { studentId, t } = guard;

  const play = await playToday(studentId);
  if (!play || play.finishedAt) return { ok: false, error: t.noGame };

  // Clipped to what the time played could plausibly have scored.
  const now = new Date();
  const seconds = Math.max(1, (now.getTime() - play.startedAt.getTime()) / 1000);
  const safe = Number.isFinite(score) ? Math.floor(score) : 0;
  const clipped = Math.max(0, Math.min(safe, Math.ceil(seconds * MAX_SCORE_PER_SECOND)));

  await prisma.minigamePlay.updateMany({
    where: { id: play.id, finishedAt: null },
    data: { score: clipped, finishedAt: now },
  });
  revalidatePath("/dashboard/game");
  return { ok: true };
}
