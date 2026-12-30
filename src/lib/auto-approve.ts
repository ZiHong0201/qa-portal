// Automatic approval of account requests: the rules, apart from the code that
// carries them out (auto-approve.server.ts), so they can be read in one place.

/** The setting's row in PortalSetting. */
export const AUTO_APPROVE_KEY = "autoApproveRequests";

/**
 * Subjects switched on when a request is approved automatically, by grade. A
 * grade not listed here (Year 6, or any new one) waits for a teacher.
 */
export const AUTO_APPROVE_SUBJECTS: Record<string, string[]> = {
  "Form 1": ["Science", "Geography", "Mathematics"],
  "Form 2": ["Science", "Geography", "Mathematics"],
  "Form 3": ["Science", "Geography", "Mathematics"],
  "Form 4": ["Biology", "Physics", "Chemistry", "Science", "Add Math"],
  "Form 5": ["Biology", "Physics", "Chemistry", "Science", "Add Math"],
};

/**
 * Approvals a day, teachers' own included. Each sends two emails (student and
 * parent), and the mail service's free plan stops at 100 a day, so 40 leaves
 * room for password resets and receipts.
 */
export const DEFAULT_PER_DAY = 40;
export const MAX_PER_DAY = 500;

/**
 * Requests made before this wait for a teacher, as they did when they were
 * made. Turning automatic approval off and on again moves it to that moment.
 */
const FIRST_SINCE = "2026-12-28T16:51:00.000Z";

export type AutoApproveSettings = { on: boolean; perDay: number; since: string };

/**
 * When a student who asks now can expect their account, for the page they see
 * after asking: within minutes, on the next morning's run once the day's
 * number is used up, or whenever a teacher gets to it.
 */
export type ReadyWhen = "soon" | "morning" | "teacher";

/** Reads the saved setting; on, at the usual number, until someone changes it. */
export function parseAutoApprove(value: string | null | undefined): AutoApproveSettings {
  const fallback = { on: true, perDay: DEFAULT_PER_DAY, since: FIRST_SINCE };
  if (!value) return fallback;
  try {
    const v = JSON.parse(value) as Partial<AutoApproveSettings>;
    return {
      on: v.on !== false,
      perDay: validPerDay(v.perDay) ?? DEFAULT_PER_DAY,
      since: typeof v.since === "string" && !Number.isNaN(Date.parse(v.since)) ? v.since : FIRST_SINCE,
    };
  } catch {
    // A setting nobody can read must not approve anyone.
    return { ...fallback, on: false };
  }
}

/** The number, if it is one that can be used. */
export function validPerDay(n: unknown): number | null {
  return typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= MAX_PER_DAY ? n : null;
}

/** When the mail service's day began: midnight UTC, 8 AM in Malaysia. */
export function startOfMailDay(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}
