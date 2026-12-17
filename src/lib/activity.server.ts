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
