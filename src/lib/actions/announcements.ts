"use server";

import { z } from "zod";
import { revalidatePath, updateTag } from "next/cache";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { redirect } from "next/navigation";
import type { Session } from "next-auth";
import { canManageCentreKept, CENTRE_KEPT_ERROR, centreKeptWithin, requireAdmin, requireSuperAdmin, visibleCentreIds } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { savePopupImage, deletePopupImage } from "@/lib/uploads";
import {
  localInputToDate,
  ANNOUNCEMENT_MAX_LENGTH,
  isPlacement,
  isPopupPlacement,
  LOGIN_SWITCHES,
  POPUP_ORDER,
  type LoginSwitch,
} from "@/lib/announcements";
import type { FormState } from "./auth";
import { parseCentreIds } from "@/lib/centres";
import { logActivity } from "@/lib/activity.server";

/** How a notice or pop-up is named in the activity log. */
const quoted = (text: string) => `"${text.length > 60 ? `${text.slice(0, 60)}...` : text}"`;
const popupName = (title: string | null) => (title ? `pop-up ${quoted(title)}` : "an untitled pop-up");

// The ticker and the pop-ups share a scheduling window, so they share this.
const windowSchema = z.object({
  startsAt: z.string().optional(),
  endsAt: z.string().optional(),
  isActive: z.coerce.boolean().optional(),
});

/**
 * Reads the two datetime-local fields as Malaysian wall-clock time and checks
 * they make a sensible window. Returned as an error string rather than a throw
 * so the form can show it inline.
 */
function parseWindow(raw: z.infer<typeof windowSchema>) {
  const startsAt = localInputToDate(raw.startsAt ?? "");
  const endsAt = localInputToDate(raw.endsAt ?? "");

  if (raw.startsAt?.trim() && !startsAt) return { error: "Start date is not a valid date." };
  if (raw.endsAt?.trim() && !endsAt) return { error: "End date is not a valid date." };
  if (startsAt && endsAt && endsAt <= startsAt) {
    return { error: "The end date must be after the start date." };
  }

  return { startsAt, endsAt, isActive: raw.isActive ?? false };
}

function readWindow(formData: FormData) {
  return windowSchema.safeParse({
    startsAt: formData.get("startsAt") ?? undefined,
    endsAt: formData.get("endsAt") ?? undefined,
    // An unchecked checkbox submits nothing at all, which coerces to false.
    isActive: formData.get("isActive") ?? false,
  });
}

/* ------------------------------ ticker ------------------------------ */

const messageSchema = z
  .string()
  .trim()
  .min(1, "Message is required")
  .max(ANNOUNCEMENT_MAX_LENGTH, `Message must be ${ANNOUNCEMENT_MAX_LENGTH} characters or fewer`);

/** Where the notice shows; a form without the field keeps the ticker. */
function readPlacement(formData: FormData) {
  const value = formData.get("placement") ?? "bar";
  return isPlacement(value) ? value : null;
}

/**
 * Whether this admin may change the notice or pop-up: a centre's admin only
 * those kept to their own centres, the super admin any. False for one that
 * does not exist.
 */
async function mayChange(session: Session, kind: "announcement" | "popup", id: string): Promise<boolean> {
  const rows =
    kind === "announcement"
      ? await prisma.announcement.findUnique({ where: { id }, select: { centres: { select: { centreId: true } } } })
      : await prisma.popupAd.findUnique({ where: { id }, select: { centres: { select: { centreId: true } } } });
  if (!rows) return false;
  return canManageCentreKept(await visibleCentreIds(session), rows.centres.map((c) => c.centreId));
}

export async function createAnnouncement(
  _prevState: FormState,
  formData: FormData
): Promise<FormState> {
  const session = await requireAdmin();

  const message = messageSchema.safeParse(formData.get("message"));
  if (!message.success) return { error: message.error.issues[0].message };
  const placement = readPlacement(formData);
  if (!placement) return { error: "Choose where the announcement shows." };

  const raw = readWindow(formData);
  if (!raw.success) return { error: raw.error.issues[0].message };
  const parsed = parseWindow(raw.data);
  if ("error" in parsed) return { error: parsed.error };
  const centres = await parseCentreIds(formData);
  if ("error" in centres) return { error: centres.error };
  if (!canManageCentreKept(await visibleCentreIds(session), centres.centreIds)) {
    return { error: CENTRE_KEPT_ERROR };
  }

  const created = await prisma.announcement.create({
    data: {
      message: message.data,
      placement,
      startsAt: parsed.startsAt,
      endsAt: parsed.endsAt,
      isActive: parsed.isActive,
      createdById: session.user.id,
      centres: { create: centres.centreIds.map((centreId) => ({ centreId })) },
    },
  });
  await logActivity(session, "announcement.create", `Posted announcement ${quoted(message.data)}`, created.id);

  updateTag(CACHE_TAGS.announcements);
  revalidatePath("/admin/announcements");
  redirect("/admin/announcements");
}

export async function updateAnnouncement(
  id: string,
  _prevState: FormState,
  formData: FormData
): Promise<FormState> {
  const session = await requireAdmin();
  if (!(await mayChange(session, "announcement", id))) return { error: "Announcement not found." };

  const message = messageSchema.safeParse(formData.get("message"));
  if (!message.success) return { error: message.error.issues[0].message };
  const placement = readPlacement(formData);
  if (!placement) return { error: "Choose where the announcement shows." };

  const raw = readWindow(formData);
  if (!raw.success) return { error: raw.error.issues[0].message };
  const parsed = parseWindow(raw.data);
  if ("error" in parsed) return { error: parsed.error };
  const centres = await parseCentreIds(formData);
  if ("error" in centres) return { error: centres.error };
  if (!canManageCentreKept(await visibleCentreIds(session), centres.centreIds)) {
    return { error: CENTRE_KEPT_ERROR };
  }

  await prisma.announcement.update({
    where: { id },
    data: {
      message: message.data,
      placement,
      startsAt: parsed.startsAt,
      endsAt: parsed.endsAt,
      isActive: parsed.isActive,
      centres: { deleteMany: {}, create: centres.centreIds.map((centreId) => ({ centreId })) },
    },
  });
  await logActivity(session, "announcement.update", `Edited announcement ${quoted(message.data)}`, id);

  updateTag(CACHE_TAGS.announcements);
  revalidatePath("/admin/announcements");
  redirect("/admin/announcements");
}

export async function toggleAnnouncementActive(id: string, isActive: boolean) {
  const session = await requireAdmin();
  if (!(await mayChange(session, "announcement", id))) return;
  const updated = await prisma.announcement.update({ where: { id }, data: { isActive } });
  await logActivity(
    session,
    "announcement.update",
    `${isActive ? "Switched on" : "Switched off"} announcement ${quoted(updated.message)}`,
    id
  );
  updateTag(CACHE_TAGS.announcements);
  revalidatePath("/admin/announcements");
}

export async function deleteAnnouncement(id: string) {
  const session = await requireAdmin();
  if (!(await mayChange(session, "announcement", id))) return;
  const deleted = await prisma.announcement.delete({ where: { id } });
  await logActivity(session, "announcement.delete", `Deleted announcement ${quoted(deleted.message)}`, id);
  updateTag(CACHE_TAGS.announcements);
  revalidatePath("/admin/announcements");
}

/* ----------------------------- pop-up ads ----------------------------- */

const popupSchema = z.object({
  title: z.string().trim().max(200).optional(),
  linkUrl: z
    .string()
    .trim()
    .max(2000)
    .optional()
    .refine((v) => !v || /^https?:\/\//i.test(v), "Link must start with http:// or https://"),
});

async function parseImage(formData: FormData): Promise<{ url?: string; error?: string }> {
  const file = formData.get("image");
  if (!(file instanceof File) || file.size === 0) return {};

  try {
    return { url: await savePopupImage(file) };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not save image." };
  }
}

export async function createPopupAd(
  _prevState: FormState,
  formData: FormData
): Promise<FormState> {
  const session = await requireAdmin();

  const fields = popupSchema.safeParse({
    title: formData.get("title") || undefined,
    linkUrl: formData.get("linkUrl") || undefined,
  });
  if (!fields.success) return { error: fields.error.issues[0].message };
  const placement = formData.get("placement") ?? "popup";
  if (!isPopupPlacement(placement)) return { error: "Choose where the image shows." };

  const raw = readWindow(formData);
  if (!raw.success) return { error: raw.error.issues[0].message };
  const parsed = parseWindow(raw.data);
  if ("error" in parsed) return { error: parsed.error };
  const centres = await parseCentreIds(formData);
  if ("error" in centres) return { error: centres.error };
  if (!canManageCentreKept(await visibleCentreIds(session), centres.centreIds)) {
    return { error: CENTRE_KEPT_ERROR };
  }

  // The image is the whole point of a pop-up, so unlike the catalogue this one
  // is required rather than optional.
  const image = await parseImage(formData);
  if (image.error) return { error: image.error };
  if (!image.url) return { error: "Please choose an image for the pop-up." };

  const created = await prisma.popupAd.create({
    data: {
      title: fields.data.title || null,
      linkUrl: fields.data.linkUrl || null,
      placement,
      imageUrl: image.url,
      startsAt: parsed.startsAt,
      endsAt: parsed.endsAt,
      isActive: parsed.isActive,
      createdById: session.user.id,
      centres: { create: centres.centreIds.map((centreId) => ({ centreId })) },
    },
  });
  await logActivity(session, "popup.create", `Added ${popupName(created.title)}`, created.id);

  updateTag(CACHE_TAGS.announcements);
  revalidatePath("/admin/announcements");
  redirect("/admin/announcements");
}

export async function updatePopupAd(
  id: string,
  _prevState: FormState,
  formData: FormData
): Promise<FormState> {
  const session = await requireAdmin();

  const existing = await prisma.popupAd.findUnique({ where: { id } });
  if (!existing || !(await mayChange(session, "popup", id))) return { error: "Pop-up not found." };

  const fields = popupSchema.safeParse({
    title: formData.get("title") || undefined,
    linkUrl: formData.get("linkUrl") || undefined,
  });
  if (!fields.success) return { error: fields.error.issues[0].message };
  const placement = formData.get("placement") ?? "popup";
  if (!isPopupPlacement(placement)) return { error: "Choose where the image shows." };

  const raw = readWindow(formData);
  if (!raw.success) return { error: raw.error.issues[0].message };
  const parsed = parseWindow(raw.data);
  if ("error" in parsed) return { error: parsed.error };
  const centres = await parseCentreIds(formData);
  if ("error" in centres) return { error: centres.error };
  if (!canManageCentreKept(await visibleCentreIds(session), centres.centreIds)) {
    return { error: CENTRE_KEPT_ERROR };
  }

  const image = await parseImage(formData);
  if (image.error) return { error: image.error };
  // Only bin the old file once the replacement is safely stored.
  if (image.url) await deletePopupImage(existing.imageUrl);

  const updated = await prisma.popupAd.update({
    where: { id },
    data: {
      title: fields.data.title || null,
      linkUrl: fields.data.linkUrl || null,
      placement,
      imageUrl: image.url ?? existing.imageUrl,
      startsAt: parsed.startsAt,
      endsAt: parsed.endsAt,
      isActive: parsed.isActive,
      centres: { deleteMany: {}, create: centres.centreIds.map((centreId) => ({ centreId })) },
    },
  });
  await logActivity(session, "popup.update", `Edited ${popupName(updated.title)}`, id);

  updateTag(CACHE_TAGS.announcements);
  revalidatePath("/admin/announcements");
  redirect("/admin/announcements");
}

export async function togglePopupAdActive(id: string, isActive: boolean) {
  const session = await requireAdmin();
  if (!(await mayChange(session, "popup", id))) return;
  const updated = await prisma.popupAd.update({ where: { id }, data: { isActive } });
  await logActivity(session, "popup.update", `${isActive ? "Switched on" : "Switched off"} ${popupName(updated.title)}`, id);
  updateTag(CACHE_TAGS.announcements);
  revalidatePath("/admin/announcements");
}

/**
 * Moves an image one place up or down the list the admin is looking at. A
 * centre's admin does not see every image, so it moves past its neighbour in
 * their own list, and past any hidden from them on the way. The rest keep
 * their order among themselves.
 */
export async function movePopupAd(id: string, direction: "up" | "down") {
  const session = await requireAdmin();
  if (!(await mayChange(session, "popup", id))) return;

  const [all, listed] = await Promise.all([
    prisma.popupAd.findMany({ orderBy: POPUP_ORDER, select: { id: true, title: true, position: true } }),
    prisma.popupAd.findMany({
      where: centreKeptWithin(await visibleCentreIds(session)),
      orderBy: POPUP_ORDER,
      select: { id: true },
    }),
  ]);
  const step = direction === "up" ? -1 : 1;
  const neighbour = listed[listed.findIndex((p) => p.id === id) + step];
  const moving = all.find((p) => p.id === id);
  if (!neighbour || !moving) return;

  const order = all.filter((p) => p.id !== id);
  const at = order.findIndex((p) => p.id === neighbour.id);
  order.splice(direction === "up" ? at : at + 1, 0, moving);

  // Numbered from 1, so an image added later (0) leads.
  await prisma.$transaction(
    order.flatMap((p, i) =>
      p.position === i + 1 ? [] : [prisma.popupAd.update({ where: { id: p.id }, data: { position: i + 1 } })]
    )
  );
  await logActivity(session, "popup.update", `Moved ${popupName(moving.title)} ${direction} the order`, id);
  updateTag(CACHE_TAGS.announcements);
  revalidatePath("/admin/announcements");
}

export async function deletePopupAd(id: string) {
  const session = await requireAdmin();

  const ad = await prisma.popupAd.findUnique({ where: { id } });
  if (!ad || !(await mayChange(session, "popup", id))) return;

  await prisma.popupAd.delete({ where: { id } });
  await deletePopupImage(ad.imageUrl);
  await logActivity(session, "popup.delete", `Deleted ${popupName(ad.title)}`, id);
  updateTag(CACHE_TAGS.announcements);
  revalidatePath("/admin/announcements");
}

/* --------------------------- login page switches --------------------------- */

// The same for every centre's login page, so the super admin's, as the
// Feedback switch is. On with no row: see LOGIN_SWITCHES.
export async function switchLoginContent(which: LoginSwitch, enabled: boolean) {
  const session = await requireSuperAdmin();
  const { key, label } = LOGIN_SWITCHES[which];
  const value = enabled ? "true" : "false";
  await prisma.portalSetting.upsert({ where: { key }, create: { key, value }, update: { value } });
  await logActivity(session, "announcement.switch", `Turned ${label.toLowerCase()} ${enabled ? "on" : "off"}`);
  updateTag(CACHE_TAGS.announcements);
  revalidatePath("/admin/announcements");
}
