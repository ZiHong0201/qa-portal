"use client";

import { useEffect, useRef } from "react";

/** A game nobody has moved on for this long has been left, not played. */
const GIVE_UP_MS = 15 * 60_000;

/**
 * Keeps the screen from going to sleep while `active`.
 *
 * Between questions a player only watches, so the phone would lock itself
 * while the teacher explains, and they would miss the next question opening.
 * `moment` changes whenever the game moves on; without that for a long while
 * the screen is let go, so a forgotten game does not drain a battery.
 *
 * Asking can be refused - older phones cannot do it, battery saver may not
 * allow it, and some only after a tap - so it is tried again on the next tap
 * and whenever the page comes back into view.
 */
export function useKeepAwake(active: boolean, moment: string) {
  const movedAt = useRef(0);
  const retry = useRef<(() => void) | null>(null);

  useEffect(() => {
    movedAt.current = Date.now();
    retry.current?.();
  }, [moment]);

  useEffect(() => {
    if (!active || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let asking = false;
    let ended = false;
    const stale = () => Date.now() - movedAt.current > GIVE_UP_MS;

    const ask = async () => {
      if (ended || asking || document.hidden || stale() || (lock && !lock.released)) return;
      asking = true;
      try {
        const got = await navigator.wakeLock.request("screen");
        if (ended) void got.release();
        else lock = got;
      } catch {
        /* the next tap tries again */
      } finally {
        asking = false;
      }
    };
    const onTry = () => void ask();
    retry.current = onTry;
    onTry();

    document.addEventListener("visibilitychange", onTry);
    document.addEventListener("click", onTry);
    const timer = setInterval(() => {
      if (stale()) void lock?.release();
    }, 60_000);
    return () => {
      ended = true;
      retry.current = null;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onTry);
      document.removeEventListener("click", onTry);
      void lock?.release();
    };
  }, [active]);
}
