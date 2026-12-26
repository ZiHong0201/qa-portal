"use server";

import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

/**
 * The student has looked at their new sets, as listed at `shownAt`: the badge
 * and the home page banner go. The time the page was made, not now, so a set
 * released a moment later still shows.
 */
export async function markNewSetsSeen(shownAt: string): Promise<void> {
  const session = await auth();
  if (!session || session.user.role !== "STUDENT") return;
  const at = new Date(shownAt);
  if (Number.isNaN(at.getTime()) || at > new Date()) return;
  // Only ever forwards, so an old tab cannot bring seen sets back.
  await prisma.user.updateMany({
    where: { id: session.user.id, OR: [{ setsSeenAt: null }, { setsSeenAt: { lt: at } }] },
    data: { setsSeenAt: at },
  });
}
