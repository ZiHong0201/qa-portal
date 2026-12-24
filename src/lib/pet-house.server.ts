import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { PET_COLLECTION_KEY, parsePetCollection, type PetCollection } from "@/lib/pet-collection";
import { dayKey } from "@/lib/check-in";
import { getStudentBalance } from "@/lib/points";
import { SNACK_BLOCKS, feed } from "@/lib/study-pet";
import {
  FOODS,
  PET_ITEMS_KEY,
  SNACKS_A_DAY,
  isFood,
  isPetItem,
  parsePetPricing,
  petPrice,
  swapsWith,
  type PetItem,
  type PetPricing,
} from "@/lib/pet-house";

export async function getPetPricing(): Promise<PetPricing> {
  const row = await prisma.portalSetting.findUnique({ where: { key: PET_ITEMS_KEY } });
  return parsePetPricing(row?.value);
}

/** Whether students can evolve and collect pets, and the growth that takes. */
export async function getPetCollection(): Promise<PetCollection> {
  const row = await prisma.portalSetting.findUnique({ where: { key: PET_COLLECTION_KEY } });
  return parsePetCollection(row?.value);
}

export async function savePetCollection(collection: PetCollection): Promise<void> {
  const value = JSON.stringify(collection);
  await prisma.portalSetting.upsert({
    where: { key: PET_COLLECTION_KEY },
    create: { key: PET_COLLECTION_KEY, value },
    update: { value },
  });
}

export async function savePetPricing(pricing: PetPricing): Promise<void> {
  const value = JSON.stringify(pricing);
  await prisma.portalSetting.upsert({
    where: { key: PET_ITEMS_KEY },
    create: { key: PET_ITEMS_KEY, value },
    update: { value },
  });
}

/** What the student has bought to keep, and how many snacks the pet will still take today. */
export async function getPetThings(
  studentId: string
): Promise<{ owned: Partial<Record<PetItem, { inUse: boolean }>>; snacksLeft: number }> {
  const [kept, snacks] = await Promise.all([
    prisma.petPurchase.findMany({
      where: { studentId, keptItem: { not: null } },
      select: { item: true, inUse: true },
    }),
    prisma.petPurchase.count({ where: { studentId, item: { in: [...FOODS] }, day: dayKey() } }),
  ]);
  return {
    owned: Object.fromEntries(kept.filter((k) => isPetItem(k.item)).map((k) => [k.item, { inUse: k.inUse }])),
    snacksLeft: Math.max(0, SNACKS_A_DAY - snacks),
  };
}

export type PetRefusal = "notReleased" | "noPet" | "owned" | "full" | "cannotAfford" | "priceChanged" | "sameName";

class PetRefused extends Error {
  constructor(readonly reason: PetRefusal) {
    super(reason);
  }
}

/**
 * A student spending points on something for their pet. A snack is eaten there
 * and then, and leaves the pet happy for the day; a rename (which needs
 * `newName`) changes its name; anything else is theirs for good and goes
 * straight on, or into the room.
 *
 * `seen` is the price the student was shown: if it has gone up or down since,
 * they are asked again rather than charged something they did not agree to.
 *
 * As with recordings, the purchase is written first and the balance read
 * after, inside one transaction, so two quick taps cannot both spend the same
 * points: an overdrawn balance rolls the second back, and the unique index
 * refuses a second of anything that is kept.
 */
export async function buyForPet(
  studentId: string,
  item: PetItem,
  seen: number,
  newName?: string
): Promise<{ ok: true; cost: number } | { ok: false; reason: PetRefusal }> {
  const today = dayKey();
  const price = petPrice(await getPetPricing(), item, today);
  if (!price) return { ok: false, reason: "notReleased" };
  const { cost } = price;
  if (cost !== seen) return { ok: false, reason: "priceChanged" };
  const food = isFood(item);
  const kept = !food && item !== "rename";
  if (item === "rename" && !newName) throw new Error("A rename needs the new name");

  try {
    await prisma.$transaction(async (tx) => {
      const row = await tx.studyPet.findUnique({ where: { ownerId: studentId }, select: { name: true, shownId: true, hungryAt: true } });
      // The one in the room, which is what gets fed, dressed and renamed.
      const shown = row?.shownId
        ? await tx.collectedPet.findFirst({ where: { id: row.shownId, ownerId: studentId }, select: { id: true, name: true } })
        : null;
      const name = shown?.name ?? row?.name;
      if (!name) throw new PetRefused("noPet");

      await tx.petPurchase.create({
        data: { studentId, item, cost, day: today, keptItem: kept ? item : null, inUse: kept },
      });
      if (food) {
        const eaten = await tx.petPurchase.count({ where: { studentId, item: { in: [...FOODS] }, day: today } });
        if (eaten > SNACKS_A_DAY) throw new PetRefused("full");
        await tx.studyPet.update({
          where: { ownerId: studentId },
          data: { treatDay: today, hungryAt: feed(row!.hungryAt, SNACK_BLOCKS, new Date()) },
        });
      } else if (item === "rename") {
        if (newName === name) throw new PetRefused("sameName");
        if (shown) await tx.collectedPet.update({ where: { id: shown.id }, data: { name: newName! } });
        else await tx.studyPet.update({ where: { ownerId: studentId }, data: { name: newName } });
      } else {
        await takeOff(tx, studentId, item);
      }
      const { balance } = await getStudentBalance(studentId, tx);
      if (cost > 0 && balance < 0) throw new PetRefused("cannotAfford");
    });
  } catch (e) {
    if (e instanceof PetRefused) return { ok: false, reason: e.reason };
    // Through the libsql adapter a unique violation arrives as P2039 rather
    // than P2002 - see isDuplicateSubmission in actions/submissions.ts.
    if (
      e instanceof Prisma.PrismaClientKnownRequestError &&
      (e.code === "P2002" || (e.code === "P2039" && /UNIQUE constraint failed/i.test(e.message)))
    ) {
      return { ok: false, reason: "owned" };
    }
    throw e;
  }
  return { ok: true, cost };
}

/** Takes off whatever is worn where `item` goes. */
async function takeOff(tx: Prisma.TransactionClient, studentId: string, item: PetItem) {
  const others = swapsWith(item);
  if (others.length === 0) return;
  await tx.petPurchase.updateMany({
    where: { studentId, keptItem: { in: others }, inUse: true },
    data: { inUse: false },
  });
}

/** Wears it or takes it off; puts it in the room or away. False if it is not theirs. */
export async function setPetThingInUse(studentId: string, item: PetItem, inUse: boolean): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    const { count } = await tx.petPurchase.updateMany({
      where: { studentId, keptItem: item },
      data: { inUse },
    });
    if (count && inUse) await takeOff(tx, studentId, item);
    return count > 0;
  });
}
