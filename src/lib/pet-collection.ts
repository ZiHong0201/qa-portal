// Collecting pets: one grows until it evolves, then the student raises another.
// No Prisma, so client components can import it.

import { ELEMENTS } from "@/lib/study-pet";

/** Growth at which a pet evolves: about two weeks for a typical student. */
export const EVOLVE_GROWTH = 120;
export const PETS_PER_ELEMENT = 3;
export const PETS_IN_ALL = PETS_PER_ELEMENT * ELEMENTS.length;

/**
 * PortalSetting key for the whole idea. Off with no row, so nothing about
 * evolving is shown to students until the super admin releases it.
 */
export const PET_COLLECTION_KEY = "petCollection";
