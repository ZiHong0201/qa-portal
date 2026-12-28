import { prisma } from "@/lib/prisma";
import { getStudentBalance } from "@/lib/points";
import type { UiLang } from "@/lib/i18n";
import { shownAtCentre } from "@/lib/centres";
import { giftExchangeKey, giftExchangeSwitchedOn } from "@/lib/gift-exchange";
import { rewardsText } from "@/lib/text/rewards";

/**
 * One student exchanging points for a gift.
 *
 * Kept apart from the server action that calls it so the action holds only
 * the who-is-asking checks (logged in, a student, not suspended) and this
 * holds the rules - which also lets the rules be tested on their own.
 */

/** Whether students at this centre (null: no centre yet) can exchange right now. */
export async function isGiftExchangeOpen(centreId: string | null): Promise<boolean> {
  const row = await prisma.portalSetting.findUnique({ where: { key: giftExchangeKey(centreId) } });
  return giftExchangeSwitchedOn(row?.value);
}

/** The same for several centres at once, in the order given - for the admin page. */
export async function giftExchangeStates(centreIds: (string | null)[]): Promise<boolean[]> {
  const rows = await prisma.portalSetting.findMany({ where: { key: { in: centreIds.map(giftExchangeKey) } } });
  const stored = new Map(rows.map((r) => [r.key, r.value]));
  return centreIds.map((id) => giftExchangeSwitchedOn(stored.get(giftExchangeKey(id))));
}

export async function setGiftExchangeOpen(centreId: string | null, open: boolean): Promise<void> {
  const key = giftExchangeKey(centreId);
  const value = String(open);
  await prisma.portalSetting.upsert({ where: { key }, create: { key, value }, update: { value } });
}

/** A gift exchange turned down for a reason the student should be told. */
class ExchangeRefused extends Error {}

export type ExchangeResult = {
  error?: string;
  success?: string;
};

export async function exchangeGift(
  studentId: string,
  itemId: string,
  lang: UiLang = "en"
): Promise<ExchangeResult> {
  const t = rewardsText[lang].gift;
  // Only a gift offered at the student's own centre: one kept to another
  // centre is, as far as this student goes, not there.
  const student = await prisma.user.findUnique({ where: { id: studentId }, select: { centreId: true } });
  // Checked here and not only on the page, so a page left open from before the
  // exchange closed cannot still spend points.
  if (!(await isGiftExchangeOpen(student?.centreId ?? null))) {
    return { error: t.exchangeClosed };
  }
  const item = await prisma.catalogueItem.findFirst({
    where: { id: itemId, ...shownAtCentre(student?.centreId ?? null) },
  });
  if (!item || !item.isActive) {
    return { error: t.itemGone };
  }

  // Everything that can say no is checked inside one transaction, after
  // the change it guards: the limit against this student's exchanges, the
  // stock taken only if any is left, and the balance read again after the
  // charge. Checking first and writing after would let two quick taps - or
  // two students after the last one - both pass the check; here the second
  // finds the first already counted, and the whole thing rolls back.
  try {
    await prisma.$transaction(async (tx) => {
      if (item.limitPerStudent !== null) {
        const already = await tx.redemption.count({
          // A rejected exchange does not use up the limit - the student
          // never got the gift, and may try again.
          where: { studentId: studentId, catalogueItemId: item.id, rejectedAt: null },
        });
        if (already >= item.limitPerStudent) {
          throw new ExchangeRefused(
            item.limitPerStudent === 1 ? t.onePerStudent : t.limitHit(item.limitPerStudent)
          );
        }
      }

      if (item.stock !== null) {
        const taken = await tx.catalogueItem.updateMany({
          where: { id: item.id, stock: { gt: 0 } },
          data: { stock: { decrement: 1 } },
        });
        if (taken.count === 0) throw new ExchangeRefused(t.soldOut);
      }

      await tx.redemption.create({
        data: {
          studentId: studentId,
          catalogueItemId: item.id,
          cost: item.cost,
        },
      });

      const { balance } = await getStudentBalance(studentId, tx);
      if (balance < 0) throw new ExchangeRefused(t.cannotAfford);
    });
  } catch (e) {
    if (e instanceof ExchangeRefused) return { error: e.message };
    throw e;
  }

  return { success: t.exchanged(item.name, item.cost) };
}

/**
 * Turns down an exchange that has not been delivered - out of stock in
 * reality, a mistake, a gift withdrawn - and gives the student their points
 * back, with the reason shown to them.
 *
 * The points return by the exchange no longer counting as spent (see the
 * balance query), so there is no second record to write that could fail on
 * its own. In the same transaction the gift's stock, if counted, goes back up
 * by one. Only a pending exchange can be rejected: once a gift has been
 * handed over, taking the points back would be a different decision.
 */
export async function rejectExchange(
  redemptionId: string,
  reason: string,
  adminId: string
): Promise<{ error?: string }> {
  const why = reason.trim();
  if (!why) return { error: "Give a reason - the student will see it." };
  if (why.length > 300) return { error: "Keep the reason to 300 characters." };

  const done = await prisma.$transaction(async (tx) => {
    const marked = await tx.redemption.updateMany({
      where: { id: redemptionId, deliveredAt: null, rejectedAt: null },
      data: { rejectedAt: new Date(), rejectionReason: why, rejectedById: adminId },
    });
    if (marked.count === 0) return false;

    const r = await tx.redemption.findUnique({
      where: { id: redemptionId },
      select: { catalogueItemId: true },
    });
    await tx.catalogueItem.updateMany({
      where: { id: r!.catalogueItemId, stock: { not: null } },
      data: { stock: { increment: 1 } },
    });
    return true;
  });
  if (!done) return { error: "That exchange has already been delivered or rejected." };
  return {};
}
