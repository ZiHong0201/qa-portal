import type { Session } from "next-auth";
import { prisma } from "@/lib/prisma";
import { dayKey, startOfDay } from "@/lib/check-in";

/**
 * The activity log: what happened in the portal, read by the super admin at
 * /admin/activity. See ActivityLog in prisma/schema.prisma.
 *
 * Three kinds of row:
 * - "login": a successful sign-in (src/auth.ts).
 * - "visit": an account's first use of the portal on a Malaysian day, so the
 *   page can count who was on each day, signed in afresh or not.
 * - everything else: something a teacher or admin changed, written by the
 *   server action that changed it, after the change succeeded.
 *
 * Logging never breaks what it records: a failed write is reported to the
 * server log and the action carries on as if nothing happened.
 */

type Actor = { id: string; name?: string | null; role: string };

async function write(actor: Actor, action: string, summary: string, targetId?: string | null) {
  try {
    let name = actor.name ?? null;
    if (!name) {
      const user = await prisma.user.findUnique({ where: { id: actor.id }, select: { name: true } });
      name = user?.name ?? "Unknown";
    }
    await prisma.activityLog.create({
      data: {
        actorId: actor.id,
        actorName: name,
        actorRole: actor.role,
        action,
        summary: summary.slice(0, 500),
        targetId: targetId ?? null,
      },
    });
  } catch (error) {
    console.error("Activity log write failed", action, error);
  }
}

/**
 * Records something a signed-in person did. Call it after the change has
 * succeeded, never before - a refused or failed action is not activity.
 *
 * `action` is a short fixed key, "<area>.<verb>" (e.g. "set.create",
 * "student.suspend"); the page groups by the part before the dot. `summary`
 * is the sentence shown on the page, naming what was changed so it still
 * reads sensibly once that thing is deleted.
 */
export async function logActivity(session: Session, action: string, summary: string, targetId?: string | null) {
  await write({ id: session.user.id, name: session.user.name, role: session.user.role }, action, summary, targetId);
}

/**
 * Records something the portal did by itself, with nobody signed in behind
 * it (for example approving an account request automatically). Shown on the
 * page as done by "Portal".
 */
export async function logSystemActivity(action: string, summary: string, targetId?: string | null) {
  try {
    await prisma.activityLog.create({
      data: { actorId: null, actorName: "Portal", actorRole: "SYSTEM", action, summary: summary.slice(0, 500), targetId: targetId ?? null },
    });
  } catch (error) {
    console.error("Activity log write failed", action, error);
  }
}

/** Records a successful sign-in. */
export async function logLogin(user: { id: string; name: string; role: string }) {
  await write(user, "login", "Signed in", user.id);
  // A sign-in is also that day's visit, so the session check does not log a
  // second row for it a moment later.
  await prisma.user.update({ where: { id: user.id }, data: { lastSeenAt: new Date() } }).catch(() => {});
}

/** How stale lastSeenAt may get before the session check writes it again. */
const SEEN_EVERY_MS = 5 * 60_000;

/**
 * Called by the session check on every request. Keeps lastSeenAt within a few
 * minutes, and logs a "visit" on the first request of each Malaysian day.
 *
 * The update is conditional on the old value, so of several requests arriving
 * together only one wins it, and only that one can log the visit.
 */
export async function noteSeen(user: { id: string; name: string; role: string; lastSeenAt: Date | null }) {
  const now = new Date();
  if (user.lastSeenAt && now.getTime() - user.lastSeenAt.getTime() < SEEN_EVERY_MS) return;
  try {
    const { count } = await prisma.user.updateMany({
      where: { id: user.id, lastSeenAt: user.lastSeenAt },
      data: { lastSeenAt: now },
    });
    if (count === 1 && (!user.lastSeenAt || user.lastSeenAt < startOfDay(dayKey(now)))) {
      await write(user, "visit", "Opened the portal", user.id);
    }
  } catch (error) {
    console.error("lastSeenAt update failed", error);
  }
}

type SessionRow = { id: string; actorId: string | null; actorRole: string; action: string; createdAt: Date };

/**
 * Points each student session on the page earned, keyed by the row that
 * began it. A session begins at a sign-in or a day's first visit and lasts
 * until the student's next one, or the end of that Malaysian day. It counts
 * what the student earned themself: quiz marks (by when they answered, so an
 * answer approved later still counts toward the session it was written in),
 * quiz bot marks and check-in bonuses - not admin adjustments.
 */
export async function pointsPerSession(rows: SessionRow[]): Promise<Map<string, number>> {
  const starts = rows.filter(
    (r) => r.actorRole === "STUDENT" && r.actorId && (r.action === "login" || r.action === "visit")
  );
  const result = new Map<string, number>();
  if (starts.length === 0) return result;

  const ids = [...new Set(starts.map((r) => r.actorId as string))];
  const endOfDay = (at: Date) => new Date(startOfDay(dayKey(at)).getTime() + 24 * 60 * 60_000);
  const from = new Date(Math.min(...starts.map((r) => r.createdAt.getTime())));
  const to = new Date(Math.max(...starts.map((r) => endOfDay(r.createdAt).getTime())));

  const [boundaries, submissions, bots, checkIns] = await Promise.all([
    prisma.activityLog.findMany({
      where: { actorId: { in: ids }, action: { in: ["login", "visit"] }, createdAt: { gt: from, lt: to } },
      select: { actorId: true, createdAt: true },
      orderBy: { createdAt: "asc" },
    }),
    prisma.submission.findMany({
      where: { studentId: { in: ids }, status: { in: ["CORRECT", "APPROVED"] }, createdAt: { gte: from, lt: to } },
      select: { studentId: true, createdAt: true, pointsAwarded: true },
    }),
    prisma.botQuestion.findMany({
      where: { studentId: { in: ids }, pointsAwarded: { gt: 0 }, answeredAt: { gte: from, lt: to } },
      select: { studentId: true, answeredAt: true, pointsAwarded: true },
    }),
    prisma.checkIn.findMany({
      where: { studentId: { in: ids }, createdAt: { gte: from, lt: to } },
      select: { studentId: true, createdAt: true, pointsAwarded: true },
    }),
  ]);

  const earned = [
    ...submissions.map((s) => ({ who: s.studentId, at: s.createdAt, points: s.pointsAwarded })),
    ...bots.map((b) => ({ who: b.studentId, at: b.answeredAt as Date, points: b.pointsAwarded })),
    ...checkIns.map((c) => ({ who: c.studentId, at: c.createdAt, points: c.pointsAwarded })),
  ];

  for (const start of starts) {
    const who = start.actorId as string;
    const begin = start.createdAt.getTime();
    const next = boundaries.find((b) => b.actorId === who && b.createdAt.getTime() > begin);
    const end = Math.min(next ? next.createdAt.getTime() : Infinity, endOfDay(start.createdAt).getTime());
    let points = 0;
    for (const e of earned) {
      const t = e.at.getTime();
      if (e.who === who && t >= begin && t < end) points += e.points;
    }
    result.set(start.id, points);
  }
  return result;
}
