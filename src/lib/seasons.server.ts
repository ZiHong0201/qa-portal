import { cache } from "react";
import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/prisma";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { LOOKS_KEY, type Look, type LookSettings, lookToday, parseLookSettings } from "@/lib/seasons";

/** The saved settings, straight from the database: for the page that changes them. */
export async function readLookSettings(): Promise<LookSettings> {
  const row = await prisma.portalSetting.findUnique({ where: { key: LOOKS_KEY } });
  return parseLookSettings(row?.value);
}

export async function saveLookSettings(settings: LookSettings): Promise<void> {
  const value = JSON.stringify(settings);
  await prisma.portalSetting.upsert({
    where: { key: LOOKS_KEY },
    create: { key: LOOKS_KEY, value },
    update: { value },
  });
}

// Every page asks, so the stored text is kept in the data cache; the actions
// drop it on a change, and the hour is only a backstop. Which design that
// means today is worked out on every request, so one starts and ends at
// midnight, Malaysian time, without anyone touching it.
const storedLooks = unstable_cache(
  async () => (await prisma.portalSetting.findUnique({ where: { key: LOOKS_KEY } }))?.value ?? null,
  ["background-designs"],
  { tags: [CACHE_TAGS.looks], revalidate: 3600 }
);

/**
 * What the portal wears right now. Decoration must never take a page down: if
 * the settings cannot be read, the calendar's own choice stands.
 */
export const getLook = cache(async (): Promise<Look> => {
  let stored: string | null = null;
  try {
    stored = await storedLooks();
  } catch (error) {
    console.error("backgrounds: could not read the settings", error);
  }
  return lookToday(parseLookSettings(stored));
});
