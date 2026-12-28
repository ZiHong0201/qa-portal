"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  canManageCentreKept,
  CENTRE_KEPT_ERROR,
  requireAdmin,
  visibleCentreIds,
  visibleStudentsWhere,
} from "@/lib/permissions";
import type { Session } from "next-auth";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { isSuspended, suspendedError } from "@/lib/suspension";
import { saveCatalogueImage, deleteCatalogueImage } from "@/lib/uploads";
import { exchangeGift, rejectExchange, setGiftExchangeOpen } from "@/lib/gift-exchange.server";
import { getUiLang } from "@/lib/i18n.server";
import { rewardsText } from "@/lib/text/rewards";
import type { FormState } from "./auth";
import { parseCentreIds } from "@/lib/centres";
import { logActivity } from "@/lib/activity.server";

/** "<gift> for <student>", naming one exchange in the activity log. */
async function exchangeName(redemptionId: string): Promise<string> {
  const r = await prisma.redemption.findUnique({
    where: { id: redemptionId },
    select: { catalogueItem: { select: { name: true } }, student: { select: { name: true } } },
  });
  return r ? `"${r.catalogueItem.name}" for ${r.student.name}` : "a gift exchange";
}


const itemSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(200),
  description: z.string().trim().max(2000).optional(),
  cost: z.coerce.number().int().min(1, "Cost must be at least 1 point").max(1_000_000),
  // Blank means "not counted" / "no limit", so both are optional numbers.
  stock: z.coerce.number().int().min(0, "Stock cannot be negative").max(100_000).optional(),
  limitPerStudent: z.coerce
    .number()
    .int()
    .min(1, "A limit must be at least 1 - leave it blank for no limit")
    .max(1000)
    .optional(),
});

/** Reads the item form. Blank number fields arrive as "" and mean "none". */
function readItemForm(formData: FormData) {
  const optionalNumber = (key: string) => {
    const v = formData.get(key);
    return typeof v === "string" && v.trim() !== "" ? v : undefined;
  };
  return itemSchema.safeParse({
    name: formData.get("name"),
    description: formData.get("description") || undefined,
    cost: formData.get("cost"),
    stock: optionalNumber("stock"),
    limitPerStudent: optionalNumber("limitPerStudent"),
  });
}

async function parseImage(formData: FormData): Promise<{ url?: string; error?: string }> {
  const file = formData.get("image");
  if (!(file instanceof File) || file.size === 0) return {};

  try {
    const url = await saveCatalogueImage(file);
    return { url };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not save image." };
  }
}

/**
 * The gift, if this admin may change it: a centre's admin only those kept to
 * their own centres, the super admin any. Null for one that does not exist
 * or is not theirs - the same answer, so neither is confirmed.
 */
async function manageableItem(session: Session, itemId: string) {
  const item = await prisma.catalogueItem.findUnique({ where: { id: itemId }, include: { centres: true } });
  if (!item) return null;
  const visible = await visibleCentreIds(session);
  return canManageCentreKept(visible, item.centres.map((c) => c.centreId)) ? item : null;
}

export async function createCatalogueItem(
  _prevState: FormState,
  formData: FormData
): Promise<FormState> {
  const session = await requireAdmin();

  const parsed = readItemForm(formData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }
  // Before the image, so a refused form does not leave an upload behind.
  const centres = await parseCentreIds(formData);
  if ("error" in centres) return { error: centres.error };
  if (!canManageCentreKept(await visibleCentreIds(session), centres.centreIds)) {
    return { error: CENTRE_KEPT_ERROR };
  }

  const image = await parseImage(formData);
  if (image.error) return { error: image.error };

  const created = await prisma.catalogueItem.create({
    data: {
      name: parsed.data.name,
      description: parsed.data.description || null,
      cost: parsed.data.cost,
      stock: parsed.data.stock ?? null,
      limitPerStudent: parsed.data.limitPerStudent ?? null,
      imageUrl: image.url,
      createdById: session.user.id,
      centres: { create: centres.centreIds.map((centreId) => ({ centreId })) },
    },
  });
  await logActivity(session, "gift.create", `Added gift "${created.name}" (${created.cost} points)`, created.id);

  revalidatePath("/admin/catalogue");
  redirect("/admin/catalogue");
}

export async function updateCatalogueItem(
  itemId: string,
  _prevState: FormState,
  formData: FormData
): Promise<FormState> {
  const session = await requireAdmin();

  const existing = await manageableItem(session, itemId);
  if (!existing) return { error: "Item not found." };

  const parsed = readItemForm(formData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }
  const centres = await parseCentreIds(formData);
  if ("error" in centres) return { error: centres.error };
  if (!canManageCentreKept(await visibleCentreIds(session), centres.centreIds)) {
    return { error: CENTRE_KEPT_ERROR };
  }

  const image = await parseImage(formData);
  if (image.error) return { error: image.error };
  if (image.url) await deleteCatalogueImage(existing.imageUrl);

  await prisma.catalogueItem.update({
    where: { id: itemId },
    data: {
      name: parsed.data.name,
      description: parsed.data.description || null,
      cost: parsed.data.cost,
      // The form shows the current count, so saving it unchanged is a no-op
      // and editing it is a stock-take correction. Topping up during the day
      // is the list's "Add stock", which adds rather than overwrites.
      stock: parsed.data.stock ?? null,
      limitPerStudent: parsed.data.limitPerStudent ?? null,
      imageUrl: image.url ?? existing.imageUrl,
      centres: {
        deleteMany: {},
        create: centres.centreIds.map((centreId) => ({ centreId })),
      },
    },
  });
  await logActivity(session, "gift.update", `Edited gift "${parsed.data.name}"`, itemId);

  revalidatePath("/admin/catalogue");
  redirect("/admin/catalogue");
}

export async function toggleCatalogueItemActive(itemId: string, isActive: boolean) {
  const session = await requireAdmin();
  const item = await manageableItem(session, itemId);
  if (!item) return;
  await prisma.catalogueItem.update({ where: { id: itemId }, data: { isActive } });
  await logActivity(session, "gift.update", `${isActive ? "Switched on" : "Switched off"} gift "${item.name}"`, itemId);
  revalidatePath("/admin/catalogue");
}

export async function deleteCatalogueItem(itemId: string) {
  const session = await requireAdmin();

  const item = await manageableItem(session, itemId);
  if (!item) return;

  const count = await prisma.redemption.count({ where: { catalogueItemId: itemId } });
  if (count > 0) {
    throw new Error(
      "This item has already been redeemed by a student and can't be deleted. Deactivate it instead."
    );
  }

  await prisma.catalogueItem.delete({ where: { id: itemId } });
  await deleteCatalogueImage(item.imageUrl);
  await logActivity(session, "gift.delete", `Deleted gift "${item.name}"`, itemId);
  revalidatePath("/admin/catalogue");
}

/**
 * Opens the gift exchange for one centre's students, or puts the "Coming soon"
 * banner back over it. Null is the students with no centre yet, who, like
 * whatever goes to every centre, are the super admin's alone. Exchanges already
 * made are untouched either way: they stay on the list to deliver or reject.
 */
export async function switchGiftExchange(centreId: string | null, open: boolean): Promise<void> {
  const session = await requireAdmin();
  if (!canManageCentreKept(await visibleCentreIds(session), centreId === null ? [] : [centreId])) {
    throw new Error("Forbidden");
  }
  const centre =
    centreId === null ? null : await prisma.centre.findUnique({ where: { id: centreId }, select: { name: true } });
  if (centreId !== null && !centre) throw new Error("That centre no longer exists.");

  await setGiftExchangeOpen(centreId, open === true);
  await logActivity(
    session,
    "gift.update",
    `${open === true ? "Opened the gift exchange" : "Turned on the gift exchange's Coming soon banner"} for ${
      centre?.name ?? "students with no centre"
    }`,
    centreId
  );
  revalidatePath("/admin/catalogue");
  revalidatePath("/dashboard/catalogue");
}

export type RedeemState = { error?: string; success?: string };

// prevState/formData are unused but required to match the useActionState action signature.
/* eslint-disable @typescript-eslint/no-unused-vars */
export async function redeemCatalogueItem(
  itemId: string,
  _prevState: RedeemState,
  _formData: FormData
): Promise<RedeemState> {
  /* eslint-enable @typescript-eslint/no-unused-vars */
  // The student sees these messages, so they come back in their language.
  const lang = await getUiLang();
  const session = await auth();
  if (!session || session.user.role !== "STUDENT") {
    return { error: rewardsText[lang].gift.mustBeStudent };
  }
  if (await isSuspended(session.user.id)) {
    return { error: suspendedError(lang) };
  }

  const result = await exchangeGift(session.user.id, itemId, lang);
  if (result.success) {
    revalidatePath("/dashboard/catalogue");
    revalidatePath("/admin/catalogue");
  }
  return { error: result.error, success: result.success };
}

/* --------------------------- stock & delivery --------------------------- */

/**
 * Adds stock to a gift - a delivery from the supplier, say. Adds to whatever
 * is there rather than setting a number, so an exchange made while the admin
 * was typing is not quietly undone. A gift not yet counted starts counting
 * from the amount added.
 */
export async function addStock(itemId: string, formData: FormData): Promise<{ error?: string }> {
  const session = await requireAdmin();
  if (!(await manageableItem(session, itemId))) return { error: "Gift not found." };
  const amount = z.coerce.number().int().min(1).max(100_000).safeParse(formData.get("amount"));
  if (!amount.success) return { error: "Enter how many to add." };

  const item = await prisma.catalogueItem.findUnique({ where: { id: itemId }, select: { stock: true, name: true } });
  if (!item) return { error: "Gift not found." };

  await prisma.catalogueItem.update({
    where: { id: itemId },
    data: item.stock === null ? { stock: amount.data } : { stock: { increment: amount.data } },
  });
  await logActivity(session, "gift.update", `Added ${amount.data} to the stock of gift "${item.name}"`, itemId);
  revalidatePath("/admin/catalogue");
  revalidatePath("/dashboard/catalogue");
  return {};
}

/** Marks exchanged gifts as handed over. Takes several, for a delivery run. */
export async function markGiftsDelivered(redemptionIds: string[]): Promise<void> {
  const session = await requireAdmin();
  if (redemptionIds.length === 0) return;
  const { count } = await prisma.redemption.updateMany({
    // Only ones still pending, so marking twice never moves the date - and
    // never a rejected one, which was refunded and is not being handed over.
    // And only their own centres' students' gifts.
    where: {
      id: { in: redemptionIds },
      deliveredAt: null,
      rejectedAt: null,
      student: await visibleStudentsWhere(session),
    },
    data: { deliveredAt: new Date(), deliveredById: session.user.id },
  });
  if (count === 1 && redemptionIds.length === 1) {
    await logActivity(session, "redemption.deliver", `Marked ${await exchangeName(redemptionIds[0])} as delivered`, redemptionIds[0]);
  } else if (count > 0) {
    await logActivity(session, "redemption.deliver", `Marked ${count} gift exchanges as delivered`);
  }
  revalidatePath("/admin/catalogue");
  revalidatePath("/dashboard/catalogue");
}

/** Puts a gift back on the to-prepare list - for one marked by mistake. */
export async function undoGiftDelivered(redemptionId: string): Promise<void> {
  const session = await requireAdmin();
  const { count } = await prisma.redemption.updateMany({
    where: { id: redemptionId, student: await visibleStudentsWhere(session) },
    data: { deliveredAt: null, deliveredById: null },
  });
  if (count > 0) {
    await logActivity(session, "redemption.update", `Moved ${await exchangeName(redemptionId)} back to the to-prepare list`, redemptionId);
  }
  revalidatePath("/admin/catalogue");
  revalidatePath("/dashboard/catalogue");
}

/**
 * Rejects a pending exchange and refunds it - the rules are in
 * rejectExchange; this adds who may do it and the pages to refresh.
 */
export async function rejectGiftExchange(
  redemptionId: string,
  reason: string
): Promise<{ error?: string }> {
  const session = await requireAdmin();
  const mine = await prisma.redemption.count({
    where: { id: redemptionId, student: await visibleStudentsWhere(session) },
  });
  if (mine === 0) return { error: "Exchange not found." };
  const result = await rejectExchange(redemptionId, reason, session.user.id);
  if (result.error) return result;
  await logActivity(session, "redemption.reject", `Rejected and refunded ${await exchangeName(redemptionId)}`, redemptionId);

  revalidatePath("/admin/catalogue");
  revalidatePath("/dashboard/catalogue");
  revalidatePath("/admin/students");
  // The nav shows the balance on every student page.
  revalidatePath("/dashboard", "layout");
  return {};
}
