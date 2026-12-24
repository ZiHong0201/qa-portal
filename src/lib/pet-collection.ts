// Collecting pets: one grows until it evolves, then the student raises another.
// No Prisma, so client components can import it.

import { DRAWN, DRAWN_EVOLVED } from "@/lib/pet-drawn";
import { ELEMENTS, SPECIES, type Element, type Species } from "@/lib/study-pet";

export const PETS_PER_ELEMENT = 3;
export const PETS_IN_ALL = PETS_PER_ELEMENT * ELEMENTS.length;

/** PortalSetting key. With no row collecting is off, and students see nothing of it. */
export const PET_COLLECTION_KEY = "petCollection";

export type PetCollection = {
  on: boolean;
  /** Right answers a pet needs to evolve. */
  evolveAt: number;
};

/** About two weeks for a typical student. */
export const DEFAULT_EVOLVE_AT = 120;
export const MIN_EVOLVE_AT = 20;
export const MAX_EVOLVE_AT = 1000;

export function parsePetCollection(value: string | null | undefined): PetCollection {
  const off = { on: false, evolveAt: DEFAULT_EVOLVE_AT };
  if (!value) return off;
  try {
    const v = JSON.parse(value);
    const n = v?.evolveAt;
    return {
      on: v?.on === true,
      evolveAt: Number.isInteger(n) && n >= MIN_EVOLVE_AT && n <= MAX_EVOLVE_AT ? n : DEFAULT_EVOLVE_AT,
    };
  } catch {
    return off;
  }
}

/** Whether its picture is ready: an animal without one is never in an egg. */
export const isDrawn = (s: Species) => DRAWN.includes(SPECIES[s].art);
/** Until its evolved picture is ready, a pet keeps growing and evolves later. */
export const canEvolveInto = (s: Species) => DRAWN_EVOLVED.includes(SPECIES[s].art);

export const speciesOf = (element: Element) =>
  (Object.keys(SPECIES) as Species[]).filter((s) => SPECIES[s].element === element);

/**
 * The animal in a new egg: one the student does not have, or any of the
 * element's once they have them all. `random` is 0 up to 1.
 */
export function speciesFor(element: Element, have: readonly Species[], random: number): Species {
  const drawn = speciesOf(element).filter(isDrawn);
  const missing = drawn.filter((s) => !have.includes(s));
  const from = missing.length > 0 ? missing : drawn;
  return from[Math.floor(random * from.length)];
}

/** One of the student's hatched pets, as My Pets lists it. */
export type OwnedPet = {
  /** Null for the one still growing. */
  id: string | null;
  species: Species;
  name: string;
  rare: boolean;
  evolved: boolean;
  shown: boolean;
};

/** What the pet has to tell the student, for the reminder on the home page. */
export type PetNews = "pick" | "hatch" | "evolve" | "next" | "hungry";
