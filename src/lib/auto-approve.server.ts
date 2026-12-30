import { prisma } from "@/lib/prisma";
import { type Unsent, approveAccountRequest } from "@/lib/account-request.server";
import { sendParentEmail, sendStudentWelcome } from "@/lib/parents.server";
import { logSystemActivity } from "@/lib/activity.server";
import {
  AUTO_APPROVE_KEY,
  AUTO_APPROVE_SUBJECTS,
  type AutoApproveSettings,
  type ReadyWhen,
  parseAutoApprove,
  startOfMailDay,
} from "@/lib/auto-approve";

const LOCK_KEY = "autoApproveLock";
const PAUSED_KEY = "autoApprovePaused";
/** Longer than any run may take, so a run cut short does not block the next for good. */
const LOCK_MS = 6 * 60_000;

const BY_TEACHER = "account-request.approve";
const BY_PORTAL = "account-request.auto-approve";

export async function getAutoApprove(): Promise<AutoApproveSettings> {
  const row = await prisma.portalSetting.findUnique({ where: { key: AUTO_APPROVE_KEY } });
  return parseAutoApprove(row?.value);
}

/**
 * Saves the switch and the daily number. Turning it on starts from now: older
 * requests stay with the teacher. Saving also ends a pause for a failed email.
 */
export async function saveAutoApprove(next: { on: boolean; perDay: number }, now = new Date()): Promise<void> {
  const before = await getAutoApprove();
  const since = next.on && !before.on ? now.toISOString() : before.since;
  await putSetting(AUTO_APPROVE_KEY, JSON.stringify({ ...next, since }));
  const pause = await getPause();
  if (pause) await putSetting(PAUSED_KEY, JSON.stringify({ ...pause, day: "" }));
}

/** Requests approved since the mail service's day began, by a teacher or by the portal. */
export async function approvedToday(now = new Date()): Promise<number> {
  return prisma.activityLog.count({
    where: { action: { in: [BY_TEACHER, BY_PORTAL] }, createdAt: { gte: startOfMailDay(now) } },
  });
}

/** The waiting requests automatic approval may deal with. */
const mayApprove = (settings: AutoApproveSettings) => ({
  createdAt: { gte: new Date(settings.since) },
  grade: { in: Object.keys(AUTO_APPROVE_SUBJECTS) },
});

/**
 * When a request made now, for this grade, will likely be approved. Goes by
 * the grade and the day's numbers alone, never by the email asked for, so the
 * page built on it gives away nothing about who has an account.
 */
export async function expectedApproval(grade: string, now = new Date()): Promise<ReadyWhen> {
  const settings = await getAutoApprove();
  if (!settings.on || !Object.hasOwn(AUTO_APPROVE_SUBJECTS, grade)) return "teacher";
  const [paused, approved, ahead] = await Promise.all([
    autoApprovePausedToday(now),
    approvedToday(now),
    prisma.accountRequest.count({ where: mayApprove(settings) }),
  ]);
  return paused || approved + ahead >= settings.perDay ? "morning" : "soon";
}

/** An email that could not be sent: the mail day it failed on, and whose it was, to send when that day is over. */
type Pause = { day: string; studentId: string; unsent: Unsent[] };

async function getPause(): Promise<Pause | null> {
  const row = await prisma.portalSetting.findUnique({ where: { key: PAUSED_KEY } });
  return row ? (JSON.parse(row.value) as Pause) : null;
}

/** Whether an email failed today, which stops automatic approval until tomorrow. */
export async function autoApprovePausedToday(now = new Date()): Promise<boolean> {
  return (await getPause())?.day === startOfMailDay(now).toISOString();
}

/** Sends the email that failed, now that the pause is over. False when it fails again. */
async function sendMissed(pause: Pause, origin: string): Promise<boolean> {
  const student = await prisma.user.findUnique({
    where: { id: pause.studentId },
    select: { id: true, name: true, email: true, centreId: true, createdAt: true, verifiedAt: true, parents: { select: { parentId: true } } },
  });
  const left = new Set(pause.unsent);
  try {
    if (student && !student.verifiedAt && left.has("student")) await sendStudentWelcome(student, student.createdAt, origin);
    left.delete("student");
    if (student && left.has("parent")) for (const p of student.parents) await sendParentEmail(p.parentId, student.id, origin);
  } catch (e) {
    console.error("automatic approval email failed again:", e instanceof Error ? e.message : e);
    await pauseToday(pause.studentId, [...left]);
    return false;
  }
  await prisma.portalSetting.deleteMany({ where: { key: PAUSED_KEY } });
  return true;
}

async function pauseToday(studentId: string, unsent: Unsent[]) {
  await putSetting(PAUSED_KEY, JSON.stringify({ day: startOfMailDay(new Date()).toISOString(), studentId, unsent } satisfies Pause));
}

/** Default subjects missing from Master Data: students would be approved without them. */
export async function missingDefaultSubjects(): Promise<string[]> {
  const wanted = [...new Set(Object.values(AUTO_APPROVE_SUBJECTS).flat())];
  const have = await prisma.subject.findMany({ where: { name: { in: wanted } }, select: { name: true } });
  return wanted.filter((w) => !have.some((h) => h.name === w));
}

/**
 * Approves waiting requests, oldest first, each as a teacher pressing
 * "Approve" would, with the usual subjects for its grade. Stops at the day's
 * number, or at the first email that cannot be sent. A request it cannot
 * approve (no usual subjects for its grade, a parent's email that is a
 * student's) stays on the list for a teacher.
 *
 * Runs after each new request and once every morning, when the mail service
 * starts a new day, for those the day before had no room for. Only one run
 * at a time, so that two together cannot pass the day's number.
 */
export async function autoApproveWaiting(portalOrigin: string, atMost: number): Promise<{ approved: number }> {
  let approved = 0;
  // A request that arrives as a run is ending finds the lock taken and is not
  // in that run's list, so look once more after letting go.
  for (let round = 0; round < 2 && approved < atMost; round++) {
    if (!(await takeLock())) return { approved };
    try {
      const n = await run(portalOrigin, atMost - approved);
      approved += n;
      if (n === 0) break;
    } finally {
      await prisma.portalSetting.update({ where: { key: LOCK_KEY }, data: { value: "" } });
    }
  }
  return { approved };
}

async function run(portalOrigin: string, atMost: number): Promise<number> {
  const settings = await getAutoApprove();
  if (!settings.on || (await autoApprovePausedToday())) return 0;
  const missed = await getPause();
  if (missed && !(await sendMissed(missed, portalOrigin))) return 0;

  const waiting = await prisma.accountRequest.findMany({
    where: mayApprove(settings),
    orderBy: { createdAt: "asc" },
  });
  if (!waiting.length) return 0;
  const missing = await missingDefaultSubjects();

  let approved = 0;
  for (const request of waiting) {
    if (approved >= atMost) break;
    // Counted afresh each time: a teacher may be approving others meanwhile,
    // or may just have turned this off.
    if ((await approvedToday()) >= settings.perDay || !(await getAutoApprove()).on) break;

    const subjects = AUTO_APPROVE_SUBJECTS[request.grade ?? ""].filter((s) => !missing.includes(s));
    const result = await approveAccountRequest(
      request.id,
      {
        name: request.name,
        grade: request.grade,
        subjects,
        centreId: request.centreId,
        parentName: request.parentName ?? "",
        parentEmail: request.parentEmail ?? "",
      },
      portalOrigin
    );
    if ("error" in result) continue;
    approved++;
    const unsent = result.unsent.length ? ` - email NOT sent to the ${result.unsent.join(" and the ")}` : "";
    await logSystemActivity(
      BY_PORTAL,
      `Approved account request from ${request.name} (${request.email}), ${request.grade}, automatically${unsent}`,
      result.studentId
    );
    if (result.unsent.length) {
      // Most likely the mail service's daily limit: no more until tomorrow,
      // rather than make accounts whose emails would not arrive.
      await pauseToday(result.studentId, result.unsent);
      break;
    }
  }
  return approved;
}

async function putSetting(key: string, value: string) {
  await prisma.portalSetting.upsert({ where: { key }, create: { key, value }, update: { value } });
}

/** The lock holds the time it runs out at; empty when free. */
async function takeLock(): Promise<boolean> {
  await prisma.portalSetting.upsert({ where: { key: LOCK_KEY }, create: { key: LOCK_KEY, value: "" }, update: {} });
  const now = Date.now();
  const { count } = await prisma.portalSetting.updateMany({
    where: { key: LOCK_KEY, value: { lt: new Date(now).toISOString() } },
    data: { value: new Date(now + LOCK_MS).toISOString() },
  });
  return count === 1;
}
