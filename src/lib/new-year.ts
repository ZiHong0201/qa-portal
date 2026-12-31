// The fireworks a student is greeted with on New Year's Day: whether today is
// the day, and whether this browser has shown them yet. Free of server
// imports: the browser uses the second half.

import { dayKey, startOfDay } from "@/lib/check-in";

/**
 * On 1 January in Malaysia, the new year and how much of the day is left;
 * null on every other day. Worked out on the server, so a phone set to
 * another time zone, or to the wrong day, makes no difference.
 */
export function newYearsDay(now: Date = new Date()): { year: number; msLeft: number } | null {
  const day = dayKey(now);
  if (!day.endsWith("-01-01")) return null;
  const year = Number(day.slice(0, 4));
  return { year, msLeft: startOfDay(`${year}-01-02`).getTime() - now.getTime() };
}

// Shown once after every login, and once in the day to a student who was
// logged in already. The login form clears the note, so the next arrival is a
// fresh one. A browser that refuses to remember shows them on each full load.
const SEEN_KEY = "new-year-fireworks";
const mark = (userId: string, year: number) => `${year}:${userId}`;

export function fireworksSeen(userId: string, year: number): boolean {
  try {
    return localStorage.getItem(SEEN_KEY) === mark(userId, year);
  } catch {
    return false;
  }
}

export function noteFireworksSeen(userId: string, year: number): void {
  try {
    localStorage.setItem(SEEN_KEY, mark(userId, year));
  } catch {}
}

export function forgetFireworksSeen(): void {
  try {
    localStorage.removeItem(SEEN_KEY);
  } catch {}
}

// Up from when the fireworks are due until they are over, so the first-visit
// tour can wait its turn instead of opening on top of them.
let busy = false;
export const fireworksBusy = () => busy;
export function setFireworksBusy(value: boolean): void {
  busy = value;
}
