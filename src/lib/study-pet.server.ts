import { randomUUID } from "crypto";
import { prisma } from "@/lib/prisma";
import { dayKey, previousDayKey } from "@/lib/check-in";
import {
  DAILY_GOAL,
  DAILY_GROWTH_CAP,
  HUNGER_BLOCK_MINUTES,
  HUNGER_FULL_MINUTES,
  feed,
  shownLookOf,
  toMinutes,
  type PetLook,
  type PetRow,
} from "@/lib/study-pet";

// About one pet in twenty hatches in its element's rare colours.
const RARE_ODDS = 20;

/**
 * Counts one correct answer towards a student's pet.
 *
 * One SQL statement, so it costs a single round trip and two answers landing
 * at once cannot both read the old count. The row is created by the first
 * correct answer if it does not exist yet - before the student has even
 * picked an egg - so nothing they do before visiting the pet page is lost.
 *
 * In SQLite every expression in an UPDATE reads the row as it was before the
 * update, so each CASE below sees the old studyDay and todayCount.
 */
export async function recordCorrectAnswer(studentId: string, now: Date = new Date()) {
  const today = dayKey(now);
  const yesterday = previousDayKey(today);
  const minute = toMinutes(now);
  // The count this answer brings today to. Used three times below, each with
  // its own bound parameter for today.
  const newCount = `(CASE WHEN "studyDay" = ? THEN "todayCount" + 1 ELSE 1 END)`;

  // The first answer of all: one growth, one answer today. DAILY_GOAL is
  // above one, so it cannot have met the goal yet.
  await prisma.$executeRawUnsafe(
    `INSERT INTO "StudyPet" ("id", "ownerId", "rare", "growth", "studyDay", "todayCount", "hungryAt")
     VALUES (?, ?, (abs(random()) % ${RARE_ODDS} = 0), 1, ?, 1, ?)
     ON CONFLICT ("ownerId") DO UPDATE SET
       "growth" = "growth" + CASE WHEN "studyDay" = ? AND "todayCount" >= ${DAILY_GROWTH_CAP} THEN 0 ELSE 1 END,
       "prevStudyDay" = CASE WHEN "studyDay" = ? THEN "prevStudyDay" ELSE "studyDay" END,
       "streak" = CASE WHEN ${newCount} = ${DAILY_GOAL}
                       THEN CASE WHEN "goalDay" = ? THEN "streak" + 1 ELSE 1 END
                       ELSE "streak" END,
       "goalDay" = CASE WHEN ${newCount} = ${DAILY_GOAL} THEN ? ELSE "goalDay" END,
       -- feed() in study-pet.ts, one block.
       "hungryAt" = MIN(? + ${HUNGER_FULL_MINUTES}, MAX(COALESCE("hungryAt", 0), ?) + ${HUNGER_BLOCK_MINUTES}),
       "todayCount" = ${newCount},
       "studyDay" = ?`,
    randomUUID(),
    studentId,
    today, // VALUES studyDay
    feed(null, 1, now), // VALUES hungryAt
    today, // growth
    today, // prevStudyDay
    today, // streak: newCount
    yesterday, // streak: was yesterday a goal day?
    today, // goalDay: newCount
    today, // goalDay: set to today
    minute, // hungryAt: full from now
    minute, // hungryAt: hungry until now
    today, // todayCount: newCount
    today // studyDay
  );
}

export const PET_ROW_SELECT = {
  element: true,
  species: true,
  evolvedAt: true,
  shownId: true,
  name: true,
  rare: true,
  growth: true,
  studyDay: true,
  todayCount: true,
  prevStudyDay: true,
  goalDay: true,
  streak: true,
  treatDay: true,
  hungryAt: true,
} as const;

type StoredPet = PetRow & {
  evolvedAt: Date | null;
  hatchedAt: Date | null;
  shownId: string | null;
  hungryAt: number | null;
  /** The evolved pets that came before it, oldest first. */
  collected: { id: string; species: string; name: string; rare: boolean }[];
};

/** The student's pet row and their collection, or null if they have never had one. */
export async function getPetRow(studentId: string): Promise<StoredPet | null> {
  const [row, inUse, collected] = await Promise.all([
    prisma.studyPet.findUnique({
      where: { ownerId: studentId },
      select: { ...PET_ROW_SELECT, hatchedAt: true },
    }),
    prisma.petPurchase.findMany({
      where: { studentId, keptItem: { not: null }, inUse: true },
      select: { item: true },
    }),
    prisma.collectedPet.findMany({
      where: { ownerId: studentId },
      orderBy: { createdAt: "asc" },
      select: { id: true, species: true, name: true, rare: true },
    }),
  ]);
  return row && { ...row, inUse: inUse.map((p) => p.item), collected };
}

/**
 * The pet each of these students has on show, by student id. Anyone who has
 * not picked an egg yet is left out.
 */
export async function getShownLooks(studentIds: string[]): Promise<Map<string, PetLook>> {
  if (studentIds.length === 0) return new Map();
  const [rows, inUse, collected] = await Promise.all([
    prisma.studyPet.findMany({
      where: { ownerId: { in: studentIds } },
      select: { ...PET_ROW_SELECT, ownerId: true },
    }),
    prisma.petPurchase.findMany({
      where: { studentId: { in: studentIds }, keptItem: { not: null }, inUse: true },
      select: { studentId: true, item: true },
    }),
    prisma.collectedPet.findMany({
      where: { ownerId: { in: studentIds } },
      select: { id: true, ownerId: true, species: true, rare: true },
    }),
  ]);
  const today = dayKey();
  const looks = new Map<string, PetLook>();
  for (const row of rows) {
    const look = shownLookOf(
      { ...row, inUse: inUse.filter((p) => p.studentId === row.ownerId).map((p) => p.item) },
      collected.find((c) => c.id === row.shownId && c.ownerId === row.ownerId) ?? null,
      today
    );
    if (look) looks.set(row.ownerId, look);
  }
  return looks;
}

/** A fresh egg's rarity, rolled once when the row is first created. */
export function rollRare(): boolean {
  return Math.floor(Math.random() * RARE_ODDS) === 0;
}
