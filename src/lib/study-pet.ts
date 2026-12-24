// Pure study-pet rules: elements, stages, the daily goal, moods. No Prisma, so
// client components can import the numbers and types without pulling the
// database client into the browser bundle. Queries live in study-pet.server.ts.

import { previousDayKey } from "@/lib/check-in";
import { CLOTHES, type Clothing } from "@/lib/pet-house";

export const ELEMENTS = ["earth", "water", "fire", "electricity", "gravity"] as const;
export type Element = (typeof ELEMENTS)[number];

export function isElement(value: unknown): value is Element {
  return typeof value === "string" && (ELEMENTS as readonly string[]).includes(value);
}

/**
 * The animals: three to an element, the first being the one everyone hatched
 * before there were more. `art` is the name of its pictures.
 */
export const SPECIES = {
  bear: { element: "earth", art: "earth" },
  mousedeer: { element: "earth", art: "mousedeer" },
  koala: { element: "earth", art: "koala" },
  otter: { element: "water", art: "water" },
  seal: { element: "water", art: "seal" },
  axolotl: { element: "water", art: "axolotl" },
  "red-panda": { element: "fire", art: "fire" },
  tiger: { element: "fire", art: "tiger" },
  dragon: { element: "fire", art: "dragon" },
  fox: { element: "electricity", art: "electricity" },
  squirrel: { element: "electricity", art: "squirrel" },
  hedgehog: { element: "electricity", art: "hedgehog" },
  bunny: { element: "gravity", art: "gravity" },
  cat: { element: "gravity", art: "cat" },
  bat: { element: "gravity", art: "bat" },
} as const satisfies Record<string, { element: Element; art: string }>;
export type Species = keyof typeof SPECIES;

export function isSpecies(value: unknown): value is Species {
  return typeof value === "string" && Object.hasOwn(SPECIES, value);
}

const FIRST_SPECIES: Record<Element, Species> = {
  earth: "bear",
  water: "otter",
  fire: "red-panda",
  electricity: "fox",
  gravity: "bunny",
};

/** The animal a stored pet is, or null before an egg is picked. */
export function speciesOfRow(pet: { element: string | null; species: string | null }): Species | null {
  if (isSpecies(pet.species)) return pet.species;
  return isElement(pet.element) ? FIRST_SPECIES[pet.element] : null;
}

// One growth point per correct answer, but no more than this many a day.
// The cap is what makes steady practice beat one huge cram: a student who
// answers 300 questions on a Sunday grows no faster than one who does 30.
export const DAILY_GROWTH_CAP = 30;

// Correct answers that count as "fed today", and that keep the streak going.
export const DAILY_GOAL = 5;

// An egg, then the pet that hatches from it. Evolving changes how it is drawn,
// not its stage.
export type Stage = "egg" | "pet";

// Correct answers before an egg is ready to hatch - about one sitting.
export const HATCH_GROWTH = 10;

// Days without a correct answer before the pet falls asleep - and, once the
// student is back, how long an absence earns a "welcome back".
export const ASLEEP_AFTER_DAYS = 3;

export const PET_NAME_MAX_LENGTH = 20;

/** Whole days from one day key to another. */
export function daysBetween(from: string, to: string): number {
  const a = Date.parse(`${from}T00:00:00Z`);
  const b = Date.parse(`${to}T00:00:00Z`);
  return Math.round((b - a) / 86_400_000);
}

export type Mood = "happy" | "content" | "waiting" | "asleep" | "back";

/** The stored bookkeeping a mood and a streak are worked out from. */
export type PetDays = {
  studyDay: string | null;
  todayCount: number;
  prevStudyDay: string | null;
  goalDay: string | null;
  streak: number;
  /** The last day it was given a snack. */
  treatDay: string | null;
};

/** Correct answers so far today - zero once the day has rolled over. */
export function countToday(pet: PetDays, today: string): number {
  return pet.studyDay === today ? pet.todayCount : 0;
}

/**
 * The streak as it stands today. It is still alive if the goal was met today
 * or yesterday (today's answers may not be in yet), and broken otherwise.
 */
export function currentStreak(pet: PetDays, today: string): number {
  if (!pet.goalDay) return 0;
  if (pet.goalDay === today || pet.goalDay === previousDayKey(today)) return pet.streak;
  return 0;
}

/**
 * How the pet feels right now. Never sad, hungry or ill: the worst it gets is
 * asleep, and the moment the student answers something it is pleased to see
 * them. A student should want to come back, not feel guilty for being away.
 */
export function moodOf(pet: PetDays, today: string): Mood {
  if (pet.treatDay === today) return "happy";
  if (pet.studyDay === today) {
    if (pet.todayCount >= DAILY_GOAL) return "happy";
    if (pet.prevStudyDay && daysBetween(pet.prevStudyDay, today) >= ASLEEP_AFTER_DAYS) {
      return "back";
    }
    return "content";
  }
  if (!pet.studyDay || daysBetween(pet.studyDay, today) >= ASLEEP_AFTER_DAYS) return "asleep";
  return "waiting";
}

/** What the status bars on the pet page show, each out of STATUS_FULL. */
export const STATUSES = ["hunger", "health", "mood"] as const;
export type Status = (typeof STATUSES)[number];
export const STATUS_FULL = 5;

/** Hunger loses a block this often, so a full pet wants feeding twice a day. */
export const HUNGER_BLOCK_MINUTES = 4 * 60;
/** From full down to the last block, which it never loses. */
export const HUNGER_FULL_MINUTES = (STATUS_FULL - 1) * HUNGER_BLOCK_MINUTES;
export const SNACK_BLOCKS = 2;

export const toMinutes = (at: Date) => Math.floor(at.getTime() / 60_000);

/** The new hungryAt after eating: that many blocks more, up to full. */
export function feed(hungryAt: number | null, blocks: number, now: Date): number {
  const minute = toMinutes(now);
  return Math.min(minute + HUNGER_FULL_MINUTES, Math.max(hungryAt ?? 0, minute) + blocks * HUNGER_BLOCK_MINUTES);
}

const MOOD_LEVEL: Record<Mood, number> = { happy: 5, back: 5, content: 4, waiting: 3, asleep: 2 };

/**
 * The status bars, worked out from what is already stored. Hunger fills a block
 * to a right answer, two to a snack, and empties by the clock; health is full while the
 * student practises and slips a block for each further day away; mood is
 * moodOf. None goes below one block and nothing comes of a low one, for the
 * reason moodOf gives: one good day puts it all right.
 */
export function statusOf(
  pet: PetDays & { hungryAt: number | null },
  today: string,
  now: Date = new Date()
): Record<Status, number> {
  const away = pet.studyDay ? daysBetween(pet.studyDay, today) : STATUS_FULL;
  const level = (n: number) => Math.min(STATUS_FULL, Math.max(1, n));
  return {
    hunger: level(1 + Math.ceil(((pet.hungryAt ?? 0) - toMinutes(now)) / HUNGER_BLOCK_MINUTES)),
    health: level(STATUS_FULL + 1 - away),
    mood: MOOD_LEVEL[moodOf(pet, today)],
  };
}

/**
 * Everything the drawing needs. Small enough to ride along with the nav's
 * query and be handed to every decorative pet on the page.
 */
export type PetLook = {
  element: Element;
  /** Which animal: the name of its pictures. */
  art: string;
  stage: Stage;
  rare: boolean;
  evolved: boolean;
  mood: Mood;
  /** What it has on, in the order it is drawn. */
  wearing: Clothing[];
};

/**
 * The pet shown to anyone without one of their own - staff, and students who
 * have not picked an egg yet. A hatched Earth pet, so the decorative pets
 * around the portal still read as "the pet" before a student has chosen.
 */
export const DEFAULT_LOOK: PetLook = {
  element: "earth",
  art: "earth",
  stage: "pet",
  rare: false,
  evolved: false,
  mood: "content",
  wearing: [],
};

/** The raw row fields the look is built from. */
export type PetRow = PetDays & {
  element: string | null;
  species: string | null;
  name: string | null;
  rare: boolean;
  growth: number;
  evolvedAt: Date | string | null;
  /** Everything of theirs in use: clothes, and furniture too. */
  inUse: string[];
};

/**
 * The drawing for a stored pet. An egg until it has both the growth to hatch
 * and a name - the naming is the hatching moment, on the pet page.
 */
export function lookOf(pet: PetRow, today: string): PetLook | null {
  const species = speciesOfRow(pet);
  if (!species) return null;
  const stage: Stage = pet.name ? "pet" : "egg";
  return {
    element: SPECIES[species].element,
    art: SPECIES[species].art,
    stage,
    // Hidden until hatching, so the egg gives nothing away.
    rare: stage !== "egg" && pet.rare,
    evolved: !!pet.evolvedAt,
    mood: moodOf(pet, today),
    wearing: stage === "egg" ? [] : CLOTHES.filter((c) => pet.inUse.includes(c)),
  };
}

/**
 * The drawing for the pet the student has chosen to show: one from their
 * collection, or else the one growing. A collected pet shares the days and the
 * clothes, so it is as happy and as well dressed as any.
 */
export function shownLookOf(
  growing: PetRow,
  collected: { species: string; rare: boolean } | null,
  today: string
): PetLook | null {
  if (!collected || !isSpecies(collected.species)) return lookOf(growing, today);
  return lookOf(
    {
      ...growing,
      species: collected.species,
      rare: collected.rare,
      // Only that it has a name and has evolved matters here.
      name: "shown",
      evolvedAt: "shown",
    },
    today
  );
}
