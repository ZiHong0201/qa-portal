"use server";

import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { isPushEndpoint } from "@/lib/push";
import { vapidPublicKey } from "@/lib/push.server";

/** Devices kept per student; past this the oldest go. */
const MAX_DEVICES = 10;

const subscriptionSchema = z.object({
  endpoint: z.string().max(2000).refine(isPushEndpoint),
  keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }),
});

async function studentId(): Promise<string | null> {
  const session = await auth();
  return session?.user.role === "STUDENT" ? session.user.id : null;
}

/** What the browser needs to sign up for pop-ups. */
export async function getPushKey(): Promise<string | null> {
  return (await studentId()) ? vapidPublicKey() : null;
}

/**
 * Keep this device's address for the student using it. A phone shared by two
 * students follows whoever is logged in: the row moves, never doubles.
 */
export async function savePushSubscription(subscription: unknown, lang: string): Promise<boolean> {
  const userId = await studentId();
  const parsed = subscriptionSchema.safeParse(subscription);
  if (!userId || !parsed.success) return false;
  const { endpoint, keys } = parsed.data;
  const data = { userId, p256dh: keys.p256dh, auth: keys.auth, lang: lang === "zh" ? "zh" : "en" };
  await prisma.pushSubscription.upsert({ where: { endpoint }, create: { endpoint, ...data }, update: data });
  const old = await prisma.pushSubscription.findMany({
    where: { userId, endpoint: { not: endpoint } },
    orderBy: { createdAt: "desc" },
    skip: MAX_DEVICES - 1,
    select: { id: true },
  });
  if (old.length > 0) {
    await prisma.pushSubscription.deleteMany({ where: { id: { in: old.map((o) => o.id) } } });
  }
  return true;
}

export async function removePushSubscription(endpoint: string): Promise<void> {
  const userId = await studentId();
  if (!userId || typeof endpoint !== "string") return;
  await prisma.pushSubscription.deleteMany({ where: { endpoint, userId } });
}
