import { generateVAPIDKeys, sendNotification } from "web-push";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { brandForCentreName } from "@/lib/brand";
import { PORTAL_ORIGIN } from "@/lib/fees";
import { SET_IS_NEW, SET_IS_OPEN } from "@/lib/new-sets.server";
import { pushText } from "@/lib/text/push";

/**
 * Pop-ups on a student's phone (web push). The student switches them on per
 * device (components/push-notices), the browser hands over an address at its
 * own push service, and releasing a set sends to every address of the students
 * the set is for. public/sw.js draws what arrives.
 */

const VAPID_KEY = "pushVapidKeys";
/** How long a phone that is off still gets the pop-up once it is back. */
const KEEP_SECONDS = 3 * 24 * 60 * 60;
const AT_ONCE = 40;

type VapidKeys = { publicKey: string; privateKey: string };
let known: VapidKeys | null = null;

/**
 * The key pair that proves to the push services a message is the portal's.
 * Made on first use and kept in the database, so there is nothing to set up.
 * It must never change: every phone signed up with this public key.
 */
async function vapidKeys(): Promise<VapidKeys> {
  if (known) return known;
  let row = await prisma.portalSetting.findUnique({ where: { key: VAPID_KEY } });
  if (!row) {
    // Two servers may get here together: the first one's pair stays, and both use it.
    await prisma.$executeRaw`
      INSERT INTO PortalSetting (key, value)
      VALUES (${VAPID_KEY}, ${JSON.stringify(generateVAPIDKeys())})
      ON CONFLICT (key) DO NOTHING`;
    row = await prisma.portalSetting.findUniqueOrThrow({ where: { key: VAPID_KEY } });
  }
  known = JSON.parse(row.value) as VapidKeys;
  return known;
}

export async function vapidPublicKey(): Promise<string> {
  return (await vapidKeys()).publicKey;
}

type Target = {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  lang: string;
  centreName: string | null;
  /** New sets waiting for this student, the one just released included. */
  waiting: number | bigint;
  /** One of the sets just released that is for this student. */
  title: string;
  subject: string;
};

/**
 * Tells the students some sets are for that they are out: one pop-up each,
 * however many were released together. Never throws: a set is released whether
 * or not the pop-ups go through, and the badge on the student's bar says the
 * same thing anyway.
 */
export async function pushNewSets(setIds: string[]): Promise<void> {
  if (setIds.length === 0) return;
  try {
    const targets = await prisma.$queryRaw<Target[]>`
      SELECT p.id, p.endpoint, p.p256dh, p.auth, p.lang, c.name AS centreName,
        MIN(s.title) AS title, MIN(s.subject) AS subject,
        (SELECT COUNT(*) FROM QuestionSet s WHERE ${SET_IS_OPEN} AND ${SET_IS_NEW}
          AND EXISTS (SELECT 1 FROM Question q WHERE q.questionSetId = s.id AND q.isActive = 1)) AS waiting
      FROM PushSubscription p
        JOIN User u ON u.id = p.userId
        JOIN QuestionSet s ON s.id IN (${Prisma.join(setIds)})
        LEFT JOIN Centre c ON c.id = u.centreId
      WHERE u.role = 'STUDENT' AND u.suspendedAt IS NULL
        AND ${SET_IS_OPEN} AND ${SET_IS_NEW}
        AND EXISTS (SELECT 1 FROM Question q WHERE q.questionSetId = s.id AND q.isActive = 1)
      GROUP BY p.id`;
    if (targets.length === 0) return;

    const vapidDetails = { subject: PORTAL_ORIGIN, ...(await vapidKeys()) };
    const gone: string[] = [];
    let failed = 0;

    const send = async (target: Target) => {
      const t = pushText[target.lang === "zh" ? "zh" : "en"];
      const brand = brandForCentreName(target.centreName);
      const waiting = Number(target.waiting);
      const message = {
        title: waiting > 1 ? t.manyTitle(waiting) : t.oneTitle(target.subject),
        body: waiting > 1 ? t.manyBody(target.title) : target.title,
        icon: brand.icons.tab,
        url: `${brand.loginPath}/dashboard/sets/new`,
      };
      try {
        await sendNotification(
          { endpoint: target.endpoint, keys: { p256dh: target.p256dh, auth: target.auth } },
          JSON.stringify(message),
          // The topic: a phone that was off gets the latest, not one per set.
          { vapidDetails, TTL: KEEP_SECONDS, urgency: "high", topic: "new-sets", timeout: 10_000 }
        );
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode;
        // Switched off in the browser, or the app was removed from the phone.
        if (status === 404 || status === 410) gone.push(target.id);
        else {
          failed += 1;
          console.error("Push failed", status ?? (error as Error).message);
        }
      }
    };
    for (let i = 0; i < targets.length; i += AT_ONCE) {
      await Promise.all(targets.slice(i, i + AT_ONCE).map(send));
    }

    if (gone.length > 0) await prisma.pushSubscription.deleteMany({ where: { id: { in: gone } } });
    console.log(`Push for set ${setIds.join(", ")}: ${targets.length - failed - gone.length} sent, ${failed} failed, ${gone.length} gone`);
  } catch (error) {
    console.error("Push for a new set failed", error);
  }
}
