// Pure daily-minigame rules. No Prisma, so the game component can import the
// numbers without pulling the database client into the browser bundle.
// Queries live in minigame.server.ts.

// Questions a student must answer today - right or wrong, in a set or with a
// quiz bot - before the day's game unlocks. Any answer counts, so a student
// who is struggling is not shut out; the integrity signals on each answer
// are there for a teacher who suspects someone is rushing through.
export const ANSWERS_TO_UNLOCK = 20;

/**
 * The PortalSetting key for the super admin's on/off switch. Off unless it
 * is "true", so a database with no row keeps the game hidden from students.
 */
export const MINIGAME_ENABLED_KEY = "minigameEnabled";
export const minigameSwitchedOn = (value: string | null | undefined) => value === "true";

// The most points the game can give in a second of play, with room to spare.
// A score above this rate is clipped rather than refused: nothing is earned
// from the game, so it is only there to keep the personal best believable.
export const MAX_SCORE_PER_SECOND = 40;

export type MinigameStatus =
  | { state: "locked"; answered: number; needed: number }
  | { state: "ready"; answered: number }
  | { state: "played"; score: number | null };

export function statusFor(answered: number, playedToday: { score: number | null } | null): MinigameStatus {
  if (playedToday) return { state: "played", score: playedToday.score };
  if (answered >= ANSWERS_TO_UNLOCK) return { state: "ready", answered };
  return { state: "locked", answered, needed: ANSWERS_TO_UNLOCK - answered };
}
