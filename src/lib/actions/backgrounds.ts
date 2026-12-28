"use server";

import { revalidatePath, updateTag } from "next/cache";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { requireSuperAdmin } from "@/lib/permissions";
import { logActivity } from "@/lib/activity.server";
import { deleteBackgroundPicture, saveBackgroundPicture } from "@/lib/uploads";
import { dayKey } from "@/lib/check-in";
import {
  MAX_OWN_NAME,
  MAX_PICTURES,
  type Days,
  type Design,
  type LookSettings,
  daysFor,
  designName,
  isDesign,
  isLookKey,
  isMove,
  isRealDay,
} from "@/lib/seasons";
import { readLookSettings, saveLookSettings } from "@/lib/seasons.server";

export type BackgroundState = { error?: string; success?: string };

// The background is every centre's at once, so only the super admin sets it.

function refresh() {
  updateTag(CACHE_TAGS.looks);
  revalidatePath("/admin/master-data/backgrounds");
}

/** The days typed for a festival: none, a good pair, or what is wrong with them. */
function readDays(design: Design, settings: LookSettings, formData: FormData): { days: Days | null } | { error: string } {
  const from = String(formData.get("from") ?? "");
  const until = String(formData.get("until") ?? "");
  if (design === "everyday" || (!from && !until)) return { days: null };
  if (!isRealDay(from) || !isRealDay(until)) return { error: "Pick both a first day and a last day." };
  if (until < from) return { error: "The last day must not be before the first day." };
  if (until < dayKey()) return { error: "Those days have already passed." };
  // The calendar's own days are not kept as the admin's, so next year's still come by themselves.
  const usual = daysFor(design, { ...settings, designs: { ...settings.designs, [design]: { ...settings.designs[design], days: null } } });
  return { days: usual && usual.from === from && usual.until === until ? null : { from, until } };
}

/** Saves one design: whether and when it shows by itself, how its pieces move, and its pictures. */
export async function saveDesign(design: string, _prev: BackgroundState, formData: FormData): Promise<BackgroundState> {
  const session = await requireSuperAdmin();
  if (!isDesign(design)) return { error: "There is no such design." };
  const settings = await readLookSettings();
  const before = settings.designs[design];

  const move = formData.get("move");
  if (!isMove(move)) return { error: "Choose how the pieces move." };
  const parsed = readDays(design, settings, formData);
  if ("error" in parsed) return { error: parsed.error };
  const on = design === "everyday" || formData.get("on") === "on";
  const ownName = String(formData.get("ownName") ?? "").trim().slice(0, MAX_OWN_NAME);

  // Only pictures this design already had can be kept: an address made up in the browser is dropped.
  const kept = before.pictures.filter((url) => formData.getAll("keep").includes(url));
  const added = formData.getAll("picture").filter((f): f is File => f instanceof File && f.size > 0);
  if (kept.length + added.length > MAX_PICTURES) return { error: `Keep to ${MAX_PICTURES} pictures for each design.` };
  if (design === "own" && on) {
    if (kept.length + added.length === 0) return { error: "Upload at least one picture first: this design has none of its own." };
    if (!parsed.days) return { error: "Pick the days it shows." };
  }

  const uploaded: string[] = [];
  try {
    for (const file of added) uploaded.push(await saveBackgroundPicture(file));
  } catch (e) {
    await Promise.all(uploaded.map(deleteBackgroundPicture));
    return { error: e instanceof Error ? e.message : "Could not save the picture." };
  }

  // Read again: uploads take a moment, and another design may have been saved meanwhile.
  const latest = await readLookSettings();
  const next: LookSettings = {
    ...latest,
    normal: design === "everyday" ? (formData.get("normal") === "plain" ? "plain" : "everyday") : latest.normal,
    ownName: design === "own" ? ownName : latest.ownName,
    designs: { ...latest.designs, [design]: { on, days: parsed.days, move, pictures: [...kept, ...uploaded] } },
  };
  // Showing by hand with nothing left to show would be a blank page.
  if (design === "own" && next.pick === "own" && next.designs.own.pictures.length === 0) next.pick = null;
  await saveLookSettings(next);
  await Promise.all(before.pictures.filter((url) => !kept.includes(url)).map(deleteBackgroundPicture));

  await logActivity(session, "background.update", `Saved the ${designName(design, next)} background`);
  refresh();
  return { success: "Saved." };
}

/** Puts a design up at once, over the calendar, until followCalendar. */
export async function showDesign(key: string) {
  const session = await requireSuperAdmin();
  if (!isLookKey(key)) return;
  const settings = await readLookSettings();
  if (key === "own" && settings.designs.own.pictures.length === 0) return;
  await saveLookSettings({ ...settings, pick: key });
  await logActivity(session, "background.show", `Put up the ${designName(key, settings)} background`);
  refresh();
}

/** Takes down a design put up by hand; the calendar decides again. */
export async function followCalendar() {
  const session = await requireSuperAdmin();
  await saveLookSettings({ ...(await readLookSettings()), pick: null });
  await logActivity(session, "background.show", "Set the background back to the calendar");
  refresh();
}
