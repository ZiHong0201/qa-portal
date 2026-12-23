"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { isSuspended, suspendedError } from "@/lib/suspension";
import { getUiLang } from "@/lib/i18n.server";
import { rollRare } from "@/lib/study-pet.server";
import { isElement, HATCH_GROWTH, PET_NAME_MAX_LENGTH } from "@/lib/study-pet";
import { buyForPet, setPetThingInUse } from "@/lib/pet-house.server";
import { isFood, isPetItem } from "@/lib/pet-house";
import { petText as t } from "@/lib/text/pet";

export type PetActionState = { error?: string; success?: string };

async function requireStudent(): Promise<{ error: string } | { studentId: string }> {
  const session = await auth();
  if (!session || session.user.role !== "STUDENT") return { error: t.mustBeStudent };
  if (await isSuspended(session.user.id)) return { error: suspendedError(await getUiLang()) };
  return { studentId: session.user.id };
}

/**
 * Picks the egg's element. Once only: the choice is meant to matter, so a
 * second pick is refused rather than quietly overwriting the first.
 */
export async function chooseElement(
  _prev: PetActionState,
  formData: FormData
): Promise<PetActionState> {
  const guard = await requireStudent();
  if ("error" in guard) return guard;

  const element = formData.get("element");
  if (!isElement(element)) return { error: t.badElement };

  const existing = await prisma.studyPet.findUnique({
    where: { ownerId: guard.studentId },
    select: { element: true },
  });
  if (existing?.element) return { error: t.alreadyPicked };

  // The row usually exists already - the first correct answer creates it -
  // but a student who opens the pet page before answering anything has none.
  // updateMany with element: null keeps a double submit from picking twice.
  if (existing) {
    await prisma.studyPet.updateMany({
      where: { ownerId: guard.studentId, element: null },
      data: { element },
    });
  } else {
    await prisma.studyPet.create({
      data: { ownerId: guard.studentId, element, rare: rollRare() },
    });
  }

  // Every decorative pet in the portal changes with it.
  revalidatePath("/dashboard", "layout");
  return {};
}

function nameSchema() {
  return z
    .string()
    .trim()
    .min(1, t.nameRequired)
    .max(PET_NAME_MAX_LENGTH, t.nameTooLong(PET_NAME_MAX_LENGTH));
}

/** Names the egg, which is the moment it hatches. */
export async function hatchPet(
  _prev: PetActionState,
  formData: FormData
): Promise<PetActionState> {
  const guard = await requireStudent();
  if ("error" in guard) return guard;

  const parsed = nameSchema().safeParse(formData.get("name"));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const pet = await prisma.studyPet.findUnique({
    where: { ownerId: guard.studentId },
    select: { element: true, name: true, growth: true },
  });
  if (!pet?.element) return { error: t.pickFirst };
  if (pet.name) return { error: t.alreadyHatched };
  if (pet.growth < HATCH_GROWTH) return { error: t.notReady };

  await prisma.studyPet.updateMany({
    where: { ownerId: guard.studentId, name: null },
    data: { name: parsed.data, hatchedAt: new Date() },
  });

  revalidatePath("/dashboard", "layout");
  return { success: t.hatched(parsed.data) };
}

export type PetHouseResult = { ok: true } | { ok: false; error: string };

/** Spends points on something for the pet, at the price the student was shown. */
export async function buyPetItem(item: string, seenPrice: number): Promise<PetHouseResult> {
  const guard = await requireStudent();
  if ("error" in guard) return { ok: false, error: guard.error };
  // A rename needs the new name: see renamePet.
  if (!isPetItem(item) || item === "rename") return { ok: false, error: t.badItem };

  const result = await buyForPet(guard.studentId, item, seenPrice);
  // Also after a refusal: whatever the page showed was out of date.
  revalidatePath("/dashboard", "layout");
  return result.ok ? { ok: true } : { ok: false, error: t.refused[result.reason] };
}

/** Spends points on a new name for the pet, at the price the student was shown. */
export async function renamePet(name: string, seenPrice: number): Promise<PetHouseResult> {
  const guard = await requireStudent();
  if ("error" in guard) return { ok: false, error: guard.error };
  const parsed = nameSchema().safeParse(name);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const result = await buyForPet(guard.studentId, "rename", seenPrice, parsed.data);
  revalidatePath("/dashboard", "layout");
  return result.ok ? { ok: true } : { ok: false, error: t.refused[result.reason] };
}

/** Puts something they own on the pet or in the room, or takes it away again. */
export async function setPetItemInUse(item: string, inUse: boolean): Promise<PetHouseResult> {
  const guard = await requireStudent();
  if ("error" in guard) return { ok: false, error: guard.error };
  if (!isPetItem(item) || isFood(item) || typeof inUse !== "boolean") return { ok: false, error: t.badItem };
  if (!(await setPetThingInUse(guard.studentId, item, inUse))) return { ok: false, error: t.badItem };
  revalidatePath("/dashboard", "layout");
  return { ok: true };
}
