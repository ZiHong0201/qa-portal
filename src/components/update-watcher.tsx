"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

// Vercel keeps a page that was opened before a deploy talking to the old
// deployment until it is properly reloaded. A home-screen app can stay open
// in the background for days, so without this a student could keep using
// code that has since been replaced, or that no longer works (the quiz bots
// once kept calling Claude after the switch to a question bank).
//
// So the page asks now and then which deployment is live, and once it has been
// left behind it reloads at a moment when nothing can be lost:
//   - when the student moves to another page, since they have only just
//     arrived there;
//   - when the app comes back to the front, unless something has been typed
//     on this page, which a reload would wipe.

const CHECK_EVERY_MS = 5 * 60_000;
// Coming back to the app checks again, but not more often than this.
const MIN_GAP_MS = 60_000;
// Remembers which deployment this tab last reloaded for, so a page that still
// comes back old (a cache somewhere in between) cannot reload over and over.
const RELOADED_FOR_KEY = "portal-reloaded-for";

function reloadFor(liveId: string) {
  try {
    if (sessionStorage.getItem(RELOADED_FOR_KEY) === liveId) return;
    sessionStorage.setItem(RELOADED_FOR_KEY, liveId);
  } catch {
    // Storage blocked: reload anyway. The next load is from the network.
  }
  window.location.reload();
}

export function UpdateWatcher() {
  const pathname = usePathname();
  // The live deployment's id, once it differs from this page's.
  const newer = useRef<string | null>(null);
  // Whether the student has typed anything since this page opened.
  const typed = useRef(false);

  useEffect(() => {
    if (newer.current) {
      reloadFor(newer.current);
      return;
    }
    typed.current = false;
  }, [pathname]);

  useEffect(() => {
    let lastCheck = 0;
    async function check() {
      // The deployment this page came from. Next.js reads it off the page as
      // it starts; locally there is none, and the watcher does nothing.
      const mine = process.env.NEXT_DEPLOYMENT_ID;
      if (!mine || newer.current || Date.now() - lastCheck < MIN_GAP_MS) return;
      lastCheck = Date.now();
      try {
        const res = await fetch("/api/version", { cache: "no-store" });
        if (!res.ok) return;
        const { id } = (await res.json()) as { id: string | null };
        if (id && id !== mine) newer.current = id;
      } catch {
        // Offline or a hiccup: try again next time.
      }
    }

    async function onVisible() {
      if (document.visibilityState !== "visible") return;
      await check();
      if (newer.current && !typed.current) reloadFor(newer.current);
    }

    const onInput = () => {
      typed.current = true;
    };

    void check();
    const timer = setInterval(() => void check(), CHECK_EVERY_MS);
    document.addEventListener("visibilitychange", onVisible);
    document.addEventListener("input", onInput, true);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      document.removeEventListener("input", onInput, true);
    };
  }, []);

  return null;
}
