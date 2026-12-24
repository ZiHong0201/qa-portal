"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { isSuspended, suspendedError } from "@/lib/suspension";
import { getUiLang } from "@/lib/i18n.server";
import { viewerBase } from "@/lib/front-door.server";
import { randomUUID } from "crypto";
import { rollRare } from "@/lib/study-pet.server";
import { isElement, isSpecies, speciesOfRow, HATCH_GROWTH, PET_NAME_MAX_LENGTH, type Element } from "@/lib/study-pet";
import { canEvolveInto, speciesFor } from "@/lib/pet-collection";
import { buyForPet, getPetCollection, setPetThingInUse } from "@/lib/pet-house.server";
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
 * Picks an egg's element. Once per egg: the choice is meant to matter, so a
 * second pick is refused rather than quietly overwriting the first, until the
 * pet from it has evolved.
 */
export async function chooseElement(
  _prev: PetActionState,
  formData: FormData
): Promise<PetActionState> {
  const guard = await requireStudent();
  if ("error" in guard) return guard;

  const element = formData.get("element");
  if (!isElement(element)) return { error: t.badElement };

  const [existing, collection] = await Promise.all([
    prisma.studyPet.findUnique({ where: { ownerId: guard.studentId } }),
    getPetCollection(),
  ]);
  if (existing?.evolvedAt && collection.on) {
    if (!(await startNextEgg(guard.studentId, element))) return { error: t.alreadyPicked };
    revalidatePath("/dashboard", "layout");
    // Off the egg picker's own address, or the next pet to evolve would land there.
    redirect(`${await viewerBase()}/dashboard/pet`);
  }
  if (existing?.element) return { error: t.alreadyPicked };
  // Until collecting is released there is one animal to an element.
  const species = collection.on ? speciesFor(element, [], Math.random()) : null;

  // The row usually exists already - the first correct answer creates it -
  // but a student who opens the pet page before answering anything has none.
  // updateMany with element: null keeps a double submit from picking twice.
  if (existing) {
    await prisma.studyPet.updateMany({
      where: { ownerId: guard.studentId, element: null },
      data: { element, species },
    });
  } else {
    await prisma.studyPet.create({
      data: { ownerId: guard.studentId, element, species, rare: rollRare() },
    });
  }

  // Every decorative pet in the portal changes with it.
  revalidatePath("/dashboard", "layout");
  return {};
}

/**
 * Moves an evolved pet into the collection and starts the row again as an egg,
 * with the growth earned since it evolved. The old pet stays on show meanwhile.
 * False if another tap got there first.
 */
async function startNextEgg(studentId: string, element: Element): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    const pet = await tx.studyPet.findUnique({ where: { ownerId: studentId } });
    const species = pet && speciesOfRow(pet);
    if (!pet?.evolvedAt || !pet.name || !species) return false;
    const { name, evolvedAt } = pet;
    const id = randomUUID();
    const before = await tx.collectedPet.findMany({ where: { ownerId: studentId }, select: { species: true } });
    const have = [species, ...before.map((p) => p.species).filter(isSpecies)];
    const { count } = await tx.studyPet.updateMany({
      where: { ownerId: studentId, evolvedAt },
      data: {
        element,
        species: speciesFor(element, have, Math.random()),
        name: null,
        hatchedAt: null,
        evolvedAt: null,
        rare: rollRare(),
        shownId: pet.shownId ?? id,
      },
    });
    if (count === 0) return false;
    await tx.collectedPet.create({
      data: { id, ownerId: studentId, species, name, rare: pet.rare, hatchedAt: pet.hatchedAt, evolvedAt },
    });
    return true;
  });
}

/** Evolves the growing pet, spending the growth it took. */
export async function evolvePet(): Promise<PetActionState> {
  const guard = await requireStudent();
  if ("error" in guard) return guard;
  const [pet, { on, evolveAt }] = await Promise.all([
    prisma.studyPet.findUnique({ where: { ownerId: guard.studentId } }),
    getPetCollection(),
  ]);
  const species = pet && speciesOfRow(pet);
  if (!on || !species || !canEvolveInto(species)) return { error: t.cannotEvolve };

  // Checked again in the update itself, so two taps cannot spend it twice.
  const { count } = await prisma.studyPet.updateMany({
    where: { ownerId: guard.studentId, name: { not: null }, evolvedAt: null, growth: { gte: evolveAt } },
    // It takes the room, to be seen.
    data: { evolvedAt: new Date(), growth: { decrement: evolveAt }, shownId: null },
  });
  revalidatePath("/dashboard", "layout");
  return count > 0 ? {} : { error: t.cannotEvolve };
}

/** Shows one of their pets around the portal: a collected one, or null for the one growing. */
export async function showPet(id: string | null): Promise<PetHouseResult> {
  const guard = await requireStudent();
  if ("error" in guard) return { ok: false, error: guard.error };
  if (id !== null) {
    const mine =
      typeof id === "string" &&
      (await prisma.collectedPet.findFirst({ where: { id, ownerId: guard.studentId }, select: { id: true } }));
    if (!mine) return { ok: false, error: t.badItem };
  }
  // An egg cannot be the one on show while there are pets to show instead.
  const { count } = await prisma.studyPet.updateMany({
    where: { ownerId: guard.studentId, ...(id === null ? { name: { not: null } } : {}) },
    data: { shownId: id },
  });
  if (count === 0) return { ok: false, error: t.badItem };
  revalidatePath("/dashboard", "layout");
  return { ok: true };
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
    // The newcomer takes the room from whoever was on show.
    data: { name: parsed.data, hatchedAt: new Date(), shownId: null },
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
