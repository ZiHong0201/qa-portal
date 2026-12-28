"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { fetchWithTimeout } from "@/lib/fetch-timeout";
import type { LiveState } from "@/lib/live";

/** A poll takes well under a second; one still going after this is stuck. */
const POLL_TIMEOUT_MS = 4_000;
/** Failed polls in a row before saying so. One is only a blip, unless it hung. */
const LOST_AFTER = 2;

/**
 * Polls a live quiz's state.
 *
 * Polling rather than a socket on purpose: the portal runs on serverless
 * functions, which cannot hold a hundred connections open, and the state is
 * small and changes a few times a minute. What would make polling wasteful -
 * a hundred phones each reaching the database - is absorbed by the CDN; see
 * the route handler.
 *
 * Paused while the page is hidden, so a phone in a pocket stops asking, and
 * re-asked the moment it is looked at again. A poll that hangs is dropped and
 * asked again, and `lost` says when the connection seems to have gone.
 */
export function useLiveState(code: string, intervalMs: number) {
  const [state, setState] = useState<LiveState | null>(null);
  const [missing, setMissing] = useState(false);
  // Server clock minus this device's clock. Phones are routinely seconds
  // wrong, and the countdown has to agree with the deadline the server
  // enforces, not with whatever the phone believes the time is.
  const [offset, setOffset] = useState(0);
  const [lost, setLost] = useState(false);
  const current = useRef<AbortController | null>(null);
  const failures = useRef(0);

  const load = useCallback(
    // "fresh" steps around the one-second CDN cache, for the moment right
    // after the host has changed something. "now" and "fresh" both replace a
    // poll already under way, which may be stuck or about to be out of date.
    async (how: "poll" | "now" | "fresh" = "poll") => {
      if (current.current) {
        if (how === "poll") return;
        current.current.abort();
      }
      const mine = new AbortController();
      current.current = mine;
      try {
        const sent = Date.now();
        const url = `/api/live/${code}${how === "fresh" ? `?fresh=${sent}` : ""}`;
        const res = await fetchWithTimeout(url, { cache: "no-store" }, POLL_TIMEOUT_MS, mine);
        const received = Date.now();
        if (current.current !== mine) return; // replaced meanwhile
        if (res.status === 404) {
          setMissing(true);
        } else {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const data = (await res.json()) as LiveState;
          // `Age` says how long the CDN had been holding this copy, so the
          // server's clock reading inside it is that much older than it looks.
          const age = Number(res.headers.get("age") ?? 0) * 1000;
          setOffset(data.serverNow + age - (sent + received) / 2);
          setMissing(false);
          setState(data);
        }
        failures.current = 0;
        setLost(false);
      } catch {
        // Offline for a moment. Keep showing the last state, and ask again.
        if (current.current !== mine) return;
        failures.current += mine.signal.aborted ? LOST_AFTER : 1;
        if (failures.current >= LOST_AFTER) setLost(true);
      } finally {
        if (current.current === mine) current.current = null;
      }
    },
    [code]
  );

  useEffect(() => {
    // Deferred a tick so the first fetch is not a setState inside the effect body.
    const first = setTimeout(() => void load(), 0);
    const timer = setInterval(() => {
      if (!document.hidden) void load();
    }, intervalMs);
    const wake = () => {
      if (!document.hidden) void load("now");
    };
    const onOffline = () => setLost(true);
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("online", wake);
    window.addEventListener("offline", onOffline);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("online", wake);
      window.removeEventListener("offline", onOffline);
      current.current?.abort();
      current.current = null;
    };
  }, [load, intervalMs]);

  const refresh = useCallback(() => load("fresh"), [load]);
  return { state, missing, offset, lost, refresh };
}

/** The server's idea of now, ticking, corrected by the measured offset. */
export function useServerNow(offset: number, tickMs = 200): number {
  const [now, setNow] = useState(() => Date.now() + offset);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now() + offset), tickMs);
    return () => clearInterval(timer);
  }, [offset, tickMs]);
  return now;
}

/** Whole seconds left until `at`, never negative. */
export function secondsUntil(at: number | null, now: number): number {
  if (at === null) return 0;
  return Math.max(0, Math.ceil((at - now) / 1000));
}
