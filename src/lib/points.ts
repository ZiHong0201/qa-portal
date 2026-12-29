import { ownSimulationsFor } from "@/lib/own-simulations";
import { SIMULATIONS_ON } from "@/lib/simulations";
import { cache } from "react";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { SET_IS_NEW, SET_IS_OPEN } from "@/lib/new-sets.server";
import { FEEDBACK_ENABLED_KEY } from "@/lib/feedback";
import { RECORDINGS_ENABLED_KEY, recordingsSwitchedOn } from "@/lib/recordings";
import { MINIGAME_ENABLED_KEY, minigameSwitchedOn } from "@/lib/minigame";
import { dayKey, previousDayKey } from "@/lib/check-in";
import {
  HATCH_GROWTH,
  lookOf,
  shownLookOf,
  speciesOfRow,
  statusOf,
  type PetLook,
  type PetRow,
} from "@/lib/study-pet";
import { PET_COLLECTION_KEY, canEvolveInto, parsePetCollection, type PetNews } from "@/lib/pet-collection";

export type StudentBalance = {
  earned: number;
  checkInBonus: number;
  /** Marks from the quiz bots (ScienceBot, PhyBot, ChemBot, BioBot): 1 per correct answer, capped daily. */
  botMarks: number;
  adjustments: number;
  redeemed: number;
  /** Spent on watching class recordings. */
  recordings: number;
  /** Spent on snacks, clothes and furniture for the pet. */
  pet: number;
  balance: number;
};

// A student's spendable points balance: marks earned from quizzes, plus daily
// check-in bonuses and any manual admin adjustments, minus whatever they've
// redeemed from the catalogue and spent on class recordings and on their pet.
// Computed from the
// underlying records rather than stored, same approach as the nav's marks
// total already used.
//
// The study pet still grows from correct answers alone. Points only buy extras
// for it (src/lib/pet-house.ts), and it never needs any of them.
//
// Note the scoreboard deliberately does NOT count check-in bonuses - it ranks
// marks earned by answering questions, so nobody climbs it by logging in.
/**
 * One row of totals, computed in a single round trip.
 *
 * This used to be five separate aggregates run in parallel. Parallel is not
 * the same as free here: the libSQL client sends every query as its own HTTP
 * request to Turso, and the database is a region away from the functions, so
 * five aggregates meant five network round trips on a page that only needed
 * one number. The nav calls this on every single page, so it was the largest
 * fixed cost in the app.
 */
type BalanceRow = {
  earned: number | bigint;
  checkInBonus: number | bigint;
  botMarks?: number | bigint;
  adjustments: number | bigint;
  redeemed: number | bigint;
  recordings?: number | bigint;
  petSpent?: number | bigint;
  // The study pet, from a LEFT JOIN - all null when the student has no row.
  petElement?: string | null;
  petSpecies?: string | null;
  petEvolvedAt?: string | null;
  // The collected pet they show instead, if any.
  shownSpecies?: string | null;
  shownRare?: number | bigint | null;
  petCollectionSetting?: string | null;
  petName?: string | null;
  petRare?: number | bigint | null;
  petGrowth?: number | bigint | null;
  petStudyDay?: string | null;
  petTodayCount?: number | bigint | null;
  petPrevStudyDay?: string | null;
  petGoalDay?: string | null;
  petStreak?: number | bigint | null;
  petTreatDay?: string | null;
  petHungryAt?: number | bigint | null;
  // What the pet has on and in its room, joined with commas.
  petInUse?: string | null;
  suspensionReason?: string | null;
  suspendedAt?: string | null;
  feedbackSetting?: string | null;
  recordingsSetting?: string | null;
  minigameSetting?: string | null;
  hasRecordings?: number | bigint | null;
  centreId?: string | null;
  mustChangePassword?: number | bigint | boolean | null;
  grade?: string | null;
  // Their subjects as a JSON array.
  subjects?: string | null;
  // The latest check-in, as "day|streak", for the streak shown in the bar.
  lastCheckIn?: string | null;
  // Written answers a teacher has marked that the student has not opened yet.
  newMarks?: number | bigint | null;
  // Feedback the teacher has answered since the student last looked.
  newReplies?: number | bigint | null;
  // Of the sets open to them, "unfinished|new": those with a question still to
  // answer, and those released since they last looked and not started yet.
  openSets?: string | null;
};

const n = (v: number | bigint | null | undefined) => Number(v ?? 0);

// `db` lets a caller run this inside its own transaction - the gift exchange
// re-checks the balance after charging, before it commits.
async function balanceRow(
  studentId: string,
  db: Prisma.TransactionClient = prisma
): Promise<BalanceRow> {
  const rows = await db.$queryRaw<BalanceRow[]>`
    SELECT
      (SELECT COALESCE(SUM(pointsAwarded), 0) FROM Submission
        WHERE studentId = ${studentId} AND status IN ('CORRECT', 'APPROVED')) AS earned,
      (SELECT COALESCE(SUM(pointsAwarded), 0) FROM CheckIn
        WHERE studentId = ${studentId}) AS checkInBonus,
      (SELECT COALESCE(SUM(pointsAwarded), 0) FROM BotQuestion
        WHERE studentId = ${studentId}) AS botMarks,
      (SELECT COALESCE(SUM(amount), 0) FROM PointAdjustment
        WHERE studentId = ${studentId}) AS adjustments,
      -- A rejected exchange is refunded by simply not counting here.
      (SELECT COALESCE(SUM(cost), 0) FROM Redemption
        WHERE studentId = ${studentId} AND rejectedAt IS NULL) AS redeemed,
      (SELECT COALESCE(SUM(cost), 0) FROM RecordingPurchase
        WHERE studentId = ${studentId}) AS recordings,
      (SELECT COALESCE(SUM(cost), 0) FROM PetPurchase
        WHERE studentId = ${studentId}) AS petSpent,
      (SELECT group_concat(keptItem) FROM PetPurchase
        WHERE studentId = ${studentId} AND inUse = 1) AS petInUse,
      (SELECT value FROM PortalSetting WHERE key = ${PET_COLLECTION_KEY}) AS petCollectionSetting,
      (SELECT suspensionReason FROM User WHERE id = ${studentId}) AS suspensionReason,
      (SELECT suspendedAt FROM User WHERE id = ${studentId}) AS suspendedAt,
      (SELECT centreId FROM User WHERE id = ${studentId}) AS centreId,
      (SELECT mustChangePassword FROM User WHERE id = ${studentId}) AS mustChangePassword,
      (SELECT grade FROM User WHERE id = ${studentId}) AS grade,
      (SELECT json_group_array(subject) FROM StudentSubject WHERE studentId = ${studentId}) AS subjects,
      (SELECT value FROM PortalSetting WHERE key = ${FEEDBACK_ENABLED_KEY}) AS feedbackSetting,
      (SELECT value FROM PortalSetting WHERE key = ${MINIGAME_ENABLED_KEY}) AS minigameSetting,
      -- The centre's own switch, else the portal-wide one saved before
      -- switches were per centre (see recordings.server.ts).
      COALESCE(
        (SELECT value FROM PortalSetting
          WHERE key = ${RECORDINGS_ENABLED_KEY} || ':' || (SELECT centreId FROM User WHERE id = ${studentId})),
        (SELECT value FROM PortalSetting WHERE key = ${RECORDINGS_ENABLED_KEY})
      ) AS recordingsSetting,
      EXISTS (SELECT 1 FROM ClassRecording
        WHERE centreId = (SELECT centreId FROM User WHERE id = ${studentId}) AND enabled = 1) AS hasRecordings,
      (SELECT day || '|' || streak FROM CheckIn
        WHERE studentId = ${studentId} ORDER BY day DESC LIMIT 1) AS lastCheckIn,
      (SELECT COUNT(*) FROM Submission
        WHERE studentId = ${studentId} AND markUnseen = 1) AS newMarks,
      (SELECT COUNT(*) FROM Feedback
        WHERE studentId = ${studentId} AND replyUnseen = 1) AS newReplies,
      -- One pass over the sets for both counts: a new set is an unfinished one.
      (SELECT COUNT(*) || '|' || COALESCE(SUM(${SET_IS_NEW}), 0)
        FROM User u JOIN QuestionSet s ON ${SET_IS_OPEN}
        WHERE u.id = ${studentId}
          AND EXISTS (SELECT 1 FROM Question q WHERE q.questionSetId = s.id AND q.isActive = 1
            AND NOT EXISTS (SELECT 1 FROM Submission a WHERE a.questionId = q.id AND a.studentId = u.id))
      ) AS openSets,
      p.element AS petElement,
      p.species AS petSpecies,
      p.evolvedAt AS petEvolvedAt,
      c.species AS shownSpecies,
      c.rare AS shownRare,
      p.name AS petName,
      p.rare AS petRare,
      p.growth AS petGrowth,
      p.studyDay AS petStudyDay,
      p.todayCount AS petTodayCount,
      p.prevStudyDay AS petPrevStudyDay,
      p.goalDay AS petGoalDay,
      p.streak AS petStreak,
      p.treatDay AS petTreatDay,
      p.hungryAt AS petHungryAt
    FROM (SELECT 1) LEFT JOIN StudyPet p ON p.ownerId = ${studentId}
      LEFT JOIN CollectedPet c ON c.id = p.shownId AND c.ownerId = p.ownerId
  `;
  return rows[0] ?? { earned: 0, checkInBonus: 0, adjustments: 0, redeemed: 0 };
}

function toBalance(r: BalanceRow): StudentBalance {
  const earned = n(r.earned);
  const checkInBonus = n(r.checkInBonus);
  const botMarks = n(r.botMarks);
  const adjustments = n(r.adjustments);
  const redeemed = n(r.redeemed);
  const recordings = n(r.recordings);
  const pet = n(r.petSpent);
  return {
    earned,
    checkInBonus,
    botMarks,
    adjustments,
    redeemed,
    recordings,
    pet,
    balance: earned + checkInBonus + botMarks + adjustments - redeemed - recordings - pet,
  };
}

export async function getStudentBalance(
  studentId: string,
  db: Prisma.TransactionClient = prisma
): Promise<StudentBalance> {
  return toBalance(await balanceRow(studentId, db));
}

export type Suspension = { reason: string; since: Date };

/**
 * The check-in streak as getCheckInState counts it: the latest row's streak
 * if that was today or yesterday (today's check-in may not be claimed yet),
 * otherwise broken.
 */
function liveStreak(lastCheckIn: string | null | undefined): number {
  if (!lastCheckIn) return 0;
  const [day, streak] = lastCheckIn.split("|");
  const today = dayKey();
  return day === today || day === previousDayKey(today) ? Number(streak) || 0 : 0;
}

/** What to remind them of, and the egg or pet it is about. */
export type PetReminder = { kind: PetNews; look: PetLook | null };

/** The drawing for the pet columns of a nav row, or null without an egg; and its news. */
function petOf(r: BalanceRow): { look: PetLook | null; news: PetReminder | null } {
  const growth = n(r.petGrowth);
  if (!r.petElement) return { look: null, news: growth >= HATCH_GROWTH ? { kind: "pick", look: null } : null };
  const pet: PetRow = {
    element: r.petElement,
    species: r.petSpecies ?? null,
    evolvedAt: r.petEvolvedAt ?? null,
    name: r.petName ?? null,
    rare: !!n(r.petRare),
    growth,
    studyDay: r.petStudyDay ?? null,
    todayCount: n(r.petTodayCount),
    prevStudyDay: r.petPrevStudyDay ?? null,
    goalDay: r.petGoalDay ?? null,
    streak: n(r.petStreak),
    treatDay: r.petTreatDay ?? null,
    inUse: r.petInUse?.split(",") ?? [],
  };
  const { on, evolveAt } = parsePetCollection(r.petCollectionSetting);
  const species = speciesOfRow(pet);
  let kind: PetNews | null = null;
  if (!pet.name) kind = growth >= HATCH_GROWTH ? "hatch" : null;
  else if (on && pet.evolvedAt) kind = "next";
  else if (on && growth >= evolveAt && species && canEvolveInto(species)) kind = "evolve";
  const shown = r.shownSpecies ? { species: r.shownSpecies, rare: !!n(r.shownRare) } : null;
  const today = dayKey();
  const look = shownLookOf(pet, shown, today);
  // Hunger is shared, so it is the pet they show that asks - once it is down to
  // the last block, and only with nothing better to tell them.
  if (!kind && pet.name && statusOf({ ...pet, hungryAt: n(r.petHungryAt) }, today).hunger === 1) {
    return { look, news: { kind: "hungry", look } };
  }
  return { look, news: kind && { kind, look: lookOf(pet, today) } };
}

/**
 * Everything the nav bar needs, in one query. The study pet rides along too,
 * so every decorative pet on the page is drawn without another round trip.
 *
 * Also whether the account is suspended, which the dashboard layout checks
 * before rendering anything. Wrapped in React's cache() so that check and the
 * nav share this one query within a request, rather than every page paying
 * an extra round trip to Tokyo for a flag that is almost always unset. The
 * admin's feedback switch rides along for the same reason: the nav link and
 * the home page banner both depend on it.
 */
export const getStudentNav = cache(
  async (
    studentId: string
  ): Promise<{
    balance: StudentBalance;
    /** How to draw the student's pet; null until they have picked an egg. */
    pet: PetLook | null;
    /** Something for them to do on the pet page; null most of the time. */
    petNews: PetReminder | null;
    feedbackEnabled: boolean;
    /** Whether the student's centre has class recordings, switched on, to show. */
    recordingsEnabled: boolean;
    /** Whether the super admin has switched the daily game on. */
    minigameEnabled: boolean;
    /** Whether the Simulations page has anything for this student. */
    simulationsEnabled: boolean;
    suspension: Suspension | null;
    /** Decides the student's scoreboard, gifts and notices. */
    centreId: string | null;
    /** Still on a password someone else chose: sent to /account first. */
    mustChangePassword: boolean;
    /** Check-in days in a row, still alive today; 0 once a day is missed. */
    checkInStreak: number;
    /** Marked written answers the student has not opened yet. */
    newMarks: number;
    /** Feedback the teacher has replied to that the student has not opened yet. */
    newReplies: number;
    /** Sets released for the student since they last looked, not started yet. */
    newSets: number;
    /** Sets open to the student with a question still to answer: the number on My Sets. */
    unfinishedSets: number;
  }> => {
    const row = await balanceRow(studentId);
    const pet = petOf(row);
    const [unfinishedSets, newSets] = (row.openSets ?? "0|0").split("|").map(Number);
    return {
      balance: toBalance(row),
      centreId: row.centreId ?? null,
      mustChangePassword: !!Number(row.mustChangePassword ?? 0),
      checkInStreak: liveStreak(row.lastCheckIn),
      newMarks: n(row.newMarks),
      newReplies: n(row.newReplies),
      newSets,
      unfinishedSets,
      pet: pet.look,
      petNews: pet.news,
      // Open unless an admin closed it, as isFeedbackEnabled reads it.
      feedbackEnabled: row.feedbackSetting !== "false",
      recordingsEnabled: !!n(row.hasRecordings) && recordingsSwitchedOn(row.recordingsSetting),
      minigameEnabled: minigameSwitchedOn(row.minigameSetting),
      simulationsEnabled:
        SIMULATIONS_ON || ownSimulationsFor(row.grade, JSON.parse(row.subjects ?? "[]")).length > 0,
      suspension: row.suspendedAt
        ? { reason: row.suspensionReason ?? "", since: new Date(row.suspendedAt) }
        : null,
    };
  }
);

export type PointsDistributed = {
  /** Marks from quizzes answered correctly or approved by a teacher. */
  quizMarks: number;
  botMarks: number;
  checkInBonus: number;
  /** Manual admin credits and deductions, class quest rewards included. */
  adjustments: number;
  /** Everything above: the points students have been given in all. */
  given: number;
  /** Gift exchanges not rejected, class recordings watched, and things for pets. */
  redeemed: number;
  recordings: number;
  pets: number;
  spent: number;
  /** Given minus spent: points still sitting in students' balances. */
  held: number;
};

/**
 * The portal's points economy in total, for the students of the given centres
 * (null: every centre). The same sums as a single student's balance above, in
 * one round trip for the same reason.
 */
export async function getPointsDistributed(visible: string[] | null): Promise<PointsDistributed> {
  const zero: PointsDistributed = {
    quizMarks: 0, botMarks: 0, checkInBonus: 0, adjustments: 0, given: 0,
    redeemed: 0, recordings: 0, pets: 0, spent: 0, held: 0,
  };
  if (visible !== null && visible.length === 0) return zero;
  const everyCentre = visible === null ? 1 : 0;
  const centres = JSON.stringify(visible ?? []);
  const rows = await prisma.$queryRaw<Record<string, number | bigint | null>[]>`
    WITH s AS (
      SELECT id FROM User WHERE role = 'STUDENT'
        AND (${everyCentre} = 1 OR centreId IN (SELECT value FROM json_each(${centres})))
    )
    SELECT
      (SELECT COALESCE(SUM(pointsAwarded), 0) FROM Submission
        WHERE studentId IN s AND status IN ('CORRECT', 'APPROVED')) AS quizMarks,
      (SELECT COALESCE(SUM(pointsAwarded), 0) FROM BotQuestion WHERE studentId IN s) AS botMarks,
      (SELECT COALESCE(SUM(pointsAwarded), 0) FROM CheckIn WHERE studentId IN s) AS checkInBonus,
      (SELECT COALESCE(SUM(amount), 0) FROM PointAdjustment WHERE studentId IN s) AS adjustments,
      (SELECT COALESCE(SUM(cost), 0) FROM Redemption
        WHERE studentId IN s AND rejectedAt IS NULL) AS redeemed,
      (SELECT COALESCE(SUM(cost), 0) FROM RecordingPurchase WHERE studentId IN s) AS recordings,
      (SELECT COALESCE(SUM(cost), 0) FROM PetPurchase WHERE studentId IN s) AS pets
  `;
  const r = rows[0];
  if (!r) return zero;
  const quizMarks = n(r.quizMarks);
  const botMarks = n(r.botMarks);
  const checkInBonus = n(r.checkInBonus);
  const adjustments = n(r.adjustments);
  const redeemed = n(r.redeemed);
  const recordings = n(r.recordings);
  const pets = n(r.pets);
  const given = quizMarks + botMarks + checkInBonus + adjustments;
  const spent = redeemed + recordings + pets;
  return {
    quizMarks, botMarks, checkInBonus, adjustments, given,
    redeemed, recordings, pets, spent, held: given - spent,
  };
}
