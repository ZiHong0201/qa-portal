"use server";

import { revalidatePath } from "next/cache";
import { requireSuperAdmin } from "@/lib/permissions";
import { logActivity } from "@/lib/activity.server";
import { savePetCollection } from "@/lib/pet-house.server";
import { MAX_EVOLVE_AT, MIN_EVOLVE_AT } from "@/lib/pet-collection";

export type PetCollectionState = { error?: string; success?: string };

/** Switches collecting pets on or off for every centre, and sets the growth evolving takes. */
export async function updatePetCollection(_prev: PetCollectionState, formData: FormData): Promise<PetCollectionState> {
  const session = await requireSuperAdmin();
  const on = formData.get("on") === "on";
  const evolveAt = Number(formData.get("evolveAt"));
  if (!Number.isInteger(evolveAt) || evolveAt < MIN_EVOLVE_AT || evolveAt > MAX_EVOLVE_AT) {
    return { error: `Enter a whole number of right answers from ${MIN_EVOLVE_AT} to ${MAX_EVOLVE_AT}.` };
  }
  await savePetCollection({ on, evolveAt });
  await logActivity(session, "pet.collection", `Collectible pets ${on ? "on" : "off"}, evolving at ${evolveAt} right answers`);
  revalidatePath("/dashboard", "layout");
  revalidatePath("/admin/master-data");
  return { success: on ? "Saved. Students can evolve and collect pets now." : "Saved. Students see nothing about collecting pets." };
}
