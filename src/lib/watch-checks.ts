// The "I'm still watching" checks of the recording player: when the next one
// is due, and what happens to it. Pure, so the timing can be tried out without
// a page around it. Times are in milliseconds.
//
// Time is added up from short ticks rather than read off the clock, so a phone
// that was locked, with its video stopped, is not logged out the moment it is
// picked up again.

export type WatchState =
  | { phase: "watching"; /** Until the next check. */ dueIn: number }
  | { phase: "checking"; /** Left to tap. */ left: number }
  | { phase: "out" };

export const FIRST_CHECK_MS = 60_000;
export const NEXT_CHECK_MIN_MS = 5 * 60_000;
export const NEXT_CHECK_MAX_MS = 10 * 60_000;
export const TAP_WITHIN_MS = 60_000;
/** The most one tick may count for: more than a busy tab's gap, far less than a sleep. */
const MAX_TICK_MS = 5_000;

export const startWatching = (): WatchState => ({ phase: "watching", dueIn: FIRST_CHECK_MS });

/** The state after `elapsed` more milliseconds. */
export function tickWatch(s: WatchState, elapsed: number): WatchState {
  const ms = Math.min(Math.max(0, elapsed), MAX_TICK_MS);
  if (s.phase === "watching") {
    const dueIn = s.dueIn - ms;
    return dueIn > 0 ? { phase: "watching", dueIn } : { phase: "checking", left: TAP_WITHIN_MS };
  }
  if (s.phase === "checking") {
    const left = s.left - ms;
    return left > 0 ? { phase: "checking", left } : { phase: "out" };
  }
  return s;
}

/** Tapped in time: the next check comes at a moment nobody can plan for. */
export function tapWatch(s: WatchState, random: number): WatchState {
  if (s.phase !== "checking") return s;
  return { phase: "watching", dueIn: NEXT_CHECK_MIN_MS + random * (NEXT_CHECK_MAX_MS - NEXT_CHECK_MIN_MS) };
}
