"use server";

import { revalidatePath } from "next/cache";
import { requireSuperAdmin } from "@/lib/permissions";
import { logActivity } from "@/lib/activity.server";
import { savePetPricing } from "@/lib/pet-house.server";
import { MAX_PET_DISCOUNT, MAX_PET_PRICE, PET_ITEMS, isDay, type PetPricing } from "@/lib/pet-house";
import { petText } from "@/lib/text/pet";

export type PetItemsState = { error?: string; success?: string };

/**
 * Decides what the Pet House sells and for how much, for every centre. What has
 * already been bought keeps what it cost, and stays with whoever bought it.
 */
export async function updatePetItems(_prev: PetItemsState, formData: FormData): Promise<PetItemsState> {
  const session = await requireSuperAdmin();

  const read = (key: string, max: number) => {
    const raw = formData.get(key);
    const n = typeof raw === "string" && raw.trim() !== "" ? Number(raw) : NaN;
    return Number.isInteger(n) && n >= 0 && n <= max ? n : null;
  };
  const items = {} as PetPricing["items"];
  for (const item of PET_ITEMS) {
    const price = read(`price:${item}`, MAX_PET_PRICE);
    const discount = read(`discount:${item}`, MAX_PET_DISCOUNT);
    if (price === null) {
      return { error: `${petText.items[item]}: enter a whole number of points up to ${MAX_PET_PRICE.toLocaleString("en")}.` };
    }
    if (discount === null) return { error: `${petText.items[item]}: enter a discount from 0 to ${MAX_PET_DISCOUNT}%.` };
    items[item] = { released: formData.get(`released:${item}`) === "on", price, discount };
  }
  const until = formData.get("discountUntil");
  if (until && !isDay(until)) return { error: "Enter the last day as a date." };

  await savePetPricing({ items, discountUntil: until ? String(until) : null });
  const released = PET_ITEMS.filter((i) => items[i].released);
  const onOffer = released.filter((i) => items[i].discount > 0).length;
  await logActivity(
    session,
    "pet.items",
    `Set the Pet House items: ${released.length} of ${PET_ITEMS.length} released${onOffer ? `, ${onOffer} on discount${until ? ` until ${until}` : ""}` : ""}`
  );
  revalidatePath("/dashboard", "layout");
  revalidatePath("/admin/master-data");
  return { success: `Saved. Students can buy ${released.length} of the ${PET_ITEMS.length} items now.` };
}
