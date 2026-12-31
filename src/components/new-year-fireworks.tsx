"use client";

import { useEffect, useRef, useState } from "react";
import { useQuietPage } from "@/components/festive/not-while-answering";
import { drawShow, makeShow, SHOW_MS, showOpacity, STILL_MS } from "@/lib/fireworks";
import { fireworksSeen, noteFireworksSeen, setFireworksBusy } from "@/lib/new-year";

/** How long the still picture stays, for someone who has asked for less motion. */
const STILL_FOR_MS = 4000;
/** How quickly a tap clears the show away. */
const CUT_SHORT_MS = 250;
/** More than this many dots gains nothing the eye can see, and a big screen would pay for them. */
const MAX_DOTS = 2_500_000;

/**
 * Fireworks over the page when a student arrives on New Year's Day (the
 * layout decides the day). Never in the way: every tap goes through to the
 * page, and the first one ends the show. It waits for a pop-up notice to be
 * closed, and for a student who landed on a question to come off it.
 */
export function NewYearFireworks({ userId, year, msLeft }: { userId: string; year: number; msLeft: number }) {
  const quiet = useQuietPage();
  const [playing, setPlaying] = useState(false);
  // From the first render: a page left open past midnight must not start late.
  const [left] = useState(msLeft);
  const layer = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const arrived = useRef(0);

  useEffect(() => {
    arrived.current ||= Date.now();
    if (quiet || fireworksSeen(userId, year)) return;
    setFireworksBusy(true);
    let timer: number;
    const tryStart = () => {
      if (Date.now() - arrived.current >= left) {
        setFireworksBusy(false);
      } else if (document.hidden || document.querySelector('[role="dialog"]')) {
        timer = window.setTimeout(tryStart, 400);
      } else {
        noteFireworksSeen(userId, year);
        setPlaying(true);
      }
    };
    timer = window.setTimeout(tryStart, 300);
    return () => {
      window.clearTimeout(timer);
      setFireworksBusy(false);
      setPlaying(false);
    };
  }, [quiet, userId, year, left]);

  useEffect(() => {
    const el = layer.current;
    const cv = canvas.current;
    if (!playing || !el || !cv) return;
    const done = () => {
      setFireworksBusy(false);
      setPlaying(false);
    };

    const ctx = cv.getContext("2d");
    let w = 0;
    let h = 0;
    const fit = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      const scale = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(MAX_DOTS / (w * h)));
      cv.width = Math.round(w * scale);
      cv.height = Math.round(h * scale);
      ctx?.setTransform(scale, 0, 0, scale, 0, 0);
    };
    fit();
    const shells = makeShow(w);

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const still = () => {
        fit();
        if (ctx) drawShow(ctx, w, h, shells, STILL_MS);
      };
      still();
      el.style.opacity = "1";
      const timer = window.setTimeout(done, STILL_FOR_MS);
      window.addEventListener("resize", still);
      document.addEventListener("pointerup", done, true);
      document.addEventListener("keydown", done, true);
      return () => {
        window.clearTimeout(timer);
        window.removeEventListener("resize", still);
        document.removeEventListener("pointerup", done, true);
        document.removeEventListener("keydown", done, true);
      };
    }

    let frame = 0;
    let t = 0;
    let before: number | null = null;
    // Set by a tap: when, in the show's own time.
    let cut: number | null = null;
    const tick = (now: number) => {
      // Capped, so a show left behind another tab carries on where it was.
      t += before === null ? 0 : Math.min(now - before, 100);
      before = now;
      const rest = cut === null ? 1 : 1 - (t - cut) / CUT_SHORT_MS;
      if (t >= SHOW_MS || rest <= 0) return done();
      el.style.opacity = String(showOpacity(t) * rest);
      if (ctx) drawShow(ctx, w, h, shells, t);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    const cutShort = () => {
      cut ??= t;
    };
    window.addEventListener("resize", fit);
    // A tap or a click, wherever it lands; a finger that scrolls ends in
    // pointercancel instead, and the show goes on.
    document.addEventListener("pointerup", cutShort, true);
    document.addEventListener("keydown", cutShort, true);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", fit);
      document.removeEventListener("pointerup", cutShort, true);
      document.removeEventListener("keydown", cutShort, true);
    };
  }, [playing]);

  if (!playing) return null;
  return (
    <div
      ref={layer}
      data-fireworks
      style={{ opacity: 0 }}
      className="pointer-events-none fixed inset-0 z-[60] overflow-hidden bg-gradient-to-b from-[#070b2b]/90 via-[#0f184a]/85 to-[#18245f]/75 print:hidden"
    >
      <canvas ref={canvas} aria-hidden className="absolute inset-0 h-full w-full" />
      <div className="absolute inset-x-0 top-[52%] px-4 text-center text-white [text-shadow:0_2px_12px_rgb(7_11_43/.9)]">
        <p className="text-[min(7.4vw,3rem)] leading-tight font-extrabold">Happy New Year {year}!</p>
        <p lang="zh" className="mt-2 text-[min(6vw,2.25rem)] font-bold text-[#ffe08a]">
          新年快乐！
        </p>
      </div>
    </div>
  );
}
