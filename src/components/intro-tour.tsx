"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useUiLang } from "@/components/ui-language";
import { fireworksBusy } from "@/lib/new-year";
import { tourText } from "@/lib/text/tour";

// A first-visit walk through the student home page, the way apps introduce
// themselves: the page dims, one part of it is lit up at a time, and a card
// beside it says what it is for. The parts are found by their data-tour
// attribute, so this file knows nothing of the pages' layout. A step lists
// the places its part may be - the bar's menus on a computer, the home
// page's tiles on a phone - and takes the first one showing; a step with
// nothing showing (the timetable when there are no classes, say) drops out.
//
// Seen-ness is kept in localStorage, per student, rather than the database:
// a student on a new phone sees it once more, which does no harm.

type StepId = keyof (typeof tourText)["en"]["steps"];
type Step = { id: StepId; targets?: string[] };

const STEPS: Step[] = [
  { id: "welcome" },
  { id: "continue", targets: ["continue"] },
  { id: "subjects", targets: ["subjects"] },
  { id: "learn", targets: ["menu-learn", "launcher-tiles"] },
  { id: "tabs", targets: ["bottom-tabs"] },
  { id: "points", targets: ["points", "wallet"] },
  { id: "rewards", targets: ["menu-rewards"] },
  { id: "checkIn", targets: ["check-in"] },
  { id: "notices", targets: ["notices"] },
  { id: "classes", targets: ["classes"] },
  { id: "pet", targets: ["pet"] },
  { id: "account", targets: ["account", "account-phone"] },
  { id: "done" },
];

/** Fired by the "Take the tour" buttons in the account menus. */
export const START_TOUR_EVENT = "intro-tour:start";
const PENDING_KEY = "intro-tour:pending";
const seenKey = (userId: string) => `intro-tour:v1:${userId}`;

/** The first of these places that is on the page and showing. */
function findTarget(names: string[] | undefined): HTMLElement | null {
  for (const name of names ?? []) {
    for (const el of document.querySelectorAll<HTMLElement>(`[data-tour="${name}"]`)) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) return el;
    }
  }
  return null;
}

function liveSteps(): Step[] {
  return STEPS.filter((s) => !s.targets || findTarget(s.targets));
}

type Box = { top: number; left: number; width: number; height: number };
const PAD = 8;
const GAP = 12;
const MARGIN = 12;
/** Room left at the top for the sticky nav bar when a tall part is scrolled up. */
const BAR_CLEAR = 72;
/** The card's height before it has been measured. */
const CARD_GUESS = 200;
/** The least of a tall part worth lighting above the card. */
const MIN_CROPPED = 120;

export function IntroTour({ userId, homePath }: { userId: string; homePath: string }) {
  const t = tourText[useUiLang()];
  const pathname = usePathname();
  const router = useRouter();

  // The steps that apply on this screen, looked for again at every move:
  // parts of the page still streaming in when the tour started join it once
  // they arrive.
  const [steps, setSteps] = useState<Step[] | null>(null);
  const [current, setCurrent] = useState<StepId>("welcome");
  const [box, setBox] = useState<Box | null>(null);
  const [cardHeight, setCardHeight] = useState(0);
  const [viewport, setViewport] = useState({ w: 0, h: 0 });
  const cardRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);

  const start = useCallback(() => {
    setSteps(liveSteps());
    setCurrent("welcome");
  }, []);

  /** One step on (+1) or back (-1), among the steps showing now. */
  const move = useCallback(
    (by: 1 | -1) => {
      const live = liveSteps();
      // By its place in the full list, in case the current step's part has gone.
      const at = STEPS.findIndex((s) => s.id === current);
      const next =
        by > 0
          ? live.find((s) => STEPS.indexOf(s) > at)
          : [...live].reverse().find((s) => STEPS.indexOf(s) < at);
      setSteps(live);
      if (next) setCurrent(next.id);
    },
    [current],
  );

  const end = useCallback(() => {
    try {
      localStorage.setItem(seenKey(userId), "1");
    } catch {}
    setSteps(null);
    setBox(null);
  }, [userId]);

  // On the home page: start by itself the first time, or when asked to from
  // another page. Waits for any pop-up notice to be closed first, and on New
  // Year's Day for the fireworks, so they are not on top of each other.
  useEffect(() => {
    if (pathname !== homePath) return;
    let pending = false;
    let seen = true;
    try {
      pending = sessionStorage.getItem(PENDING_KEY) === "1";
      sessionStorage.removeItem(PENDING_KEY);
      seen = localStorage.getItem(seenKey(userId)) === "1";
    } catch {}
    if (!pending && seen) return;
    let timer: number;
    const tryStart = () => {
      if (fireworksBusy() || document.querySelector('[role="dialog"]')) {
        timer = window.setTimeout(tryStart, 600);
      } else {
        start();
      }
    };
    timer = window.setTimeout(tryStart, 700);
    return () => window.clearTimeout(timer);
  }, [pathname, homePath, userId, start]);

  // The account menus' "Take the tour": straight away at home, else go home first.
  useEffect(() => {
    const onStart = () => {
      if (pathname === homePath) {
        start();
      } else {
        try {
          sessionStorage.setItem(PENDING_KEY, "1");
        } catch {}
        router.push(homePath);
      }
    };
    window.addEventListener(START_TOUR_EVENT, onStart);
    return () => window.removeEventListener(START_TOUR_EVENT, onStart);
  }, [pathname, homePath, router, start]);

  const step = steps ? (STEPS.find((s) => s.id === current) ?? null) : null;
  const index = steps ? steps.findIndex((s) => s.id === current) : -1;

  // Bring the step's part into view, then follow it each frame: it may still
  // be scrolling there, and the page can shift under it.
  useEffect(() => {
    if (!step) return;
    const el = findTarget(step.targets);
    // A step with no part to light up draws no spotlight whatever the box says.
    if (!el) return;
    const fixed = (() => {
      for (let n: HTMLElement | null = el; n; n = n.parentElement) {
        const pos = getComputedStyle(n).position;
        if (pos === "fixed" || pos === "sticky") return true;
      }
      return false;
    })();
    if (!fixed) {
      // Centred if it fits on screen with the card; a taller part (the
      // subjects on a phone) goes to the top, under the bar, so its start is
      // what shows - centring it put its heading off the top of the screen.
      const r = el.getBoundingClientRect();
      const room = window.innerHeight - BAR_CLEAR - (cardRef.current?.offsetHeight ?? CARD_GUESS) - GAP - MARGIN;
      if (r.height + PAD * 2 > room) {
        window.scrollTo({ top: window.scrollY + r.top - BAR_CLEAR - PAD, behavior: "smooth" });
      } else {
        el.scrollIntoView({ block: "center", behavior: "smooth" });
      }
    }
    let frame = 0;
    let last = "";
    const follow = () => {
      const r = el.getBoundingClientRect();
      const key = `${r.top}|${r.left}|${r.width}|${r.height}|${window.innerWidth}|${window.innerHeight}`;
      if (key !== last) {
        last = key;
        setBox({ top: r.top - PAD, left: r.left - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2 });
        setViewport({ w: window.innerWidth, h: window.innerHeight });
      }
      frame = requestAnimationFrame(follow);
    };
    follow();
    return () => cancelAnimationFrame(frame);
  }, [step]);

  // Keys: arrows to move, Escape to leave. Focus on Next so Enter works too.
  useEffect(() => {
    if (!steps) return;
    nextRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") end();
      else if (e.key === "ArrowRight") move(1);
      else if (e.key === "ArrowLeft") move(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [steps, end, move]);

  useLayoutEffect(() => {
    if (cardRef.current) setCardHeight(cardRef.current.offsetHeight);
  }, [step, box]);

  if (!steps || !step) return null;

  const text = t.steps[step.id];
  const isFirst = current === "welcome";
  const isLast = current === "done";
  let spotlit = step.targets ? box : null;

  // The card goes below the lit part if it fits, else above. A part too tall
  // for either is lit only down to where the card begins, so the card sits
  // under what shows of it rather than on top; with nothing lit, the card is
  // in the middle.
  const cardWidth = Math.min(360, (viewport.w || 400) - MARGIN * 2);
  let cardStyle: React.CSSProperties;
  if (spotlit && viewport.w) {
    const below = spotlit.top + spotlit.height + GAP;
    const above = spotlit.top - GAP - cardHeight;
    const cropped = viewport.h - MARGIN - cardHeight - GAP - spotlit.top;
    let top: number;
    if (below + cardHeight <= viewport.h - MARGIN) {
      top = below;
    } else if (above >= MARGIN) {
      top = above;
    } else if (cropped >= MIN_CROPPED) {
      spotlit = { ...spotlit, height: cropped };
      top = spotlit.top + cropped + GAP;
    } else {
      top = viewport.h - cardHeight - MARGIN;
    }
    const left = Math.min(
      Math.max(spotlit.left + spotlit.width / 2 - cardWidth / 2, MARGIN),
      viewport.w - cardWidth - MARGIN,
    );
    cardStyle = { top, left, width: cardWidth };
  } else {
    cardStyle = { top: "50%", left: "50%", width: cardWidth, transform: "translate(-50%, -50%)" };
  }

  return (
    <div className="fixed inset-0 z-[70]">
      {/* Catches clicks, so the page underneath stays put until the tour ends. */}
      <div className={`absolute inset-0 ${spotlit ? "" : "bg-slate-900/60"}`} aria-hidden />

      {spotlit && (
        <div
          aria-hidden
          className="pointer-events-none absolute rounded-2xl ring-2 ring-sky-300 transition-all duration-300 ease-out"
          style={{
            top: spotlit.top,
            left: spotlit.left,
            width: spotlit.width,
            height: spotlit.height,
            boxShadow: "0 0 0 9999px rgba(15, 23, 42, 0.6)",
          }}
        />
      )}

      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="intro-tour-title"
        aria-describedby="intro-tour-body"
        className="animate-fade-in absolute rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl transition-[top,left] duration-300 ease-out"
        style={cardStyle}
      >
        <div className="flex items-start justify-between gap-3">
          <h2 id="intro-tour-title" className="text-lg font-bold text-sky-950">
            {text.title}
          </h2>
          {!isLast && (
            <button
              type="button"
              onClick={end}
              className="shrink-0 pt-1 text-xs font-medium whitespace-nowrap text-slate-400 hover:text-slate-600"
            >
              {t.skip}
            </button>
          )}
        </div>
        <p id="intro-tour-body" className="mt-2 text-sm leading-relaxed text-slate-600">
          {text.body}
        </p>

        <div className="mt-5 flex items-center justify-between gap-3">
          {/* Progress dots, one per step. */}
          <div className="flex items-center gap-1.5" aria-label={t.progress(index + 1, steps.length)}>
            {steps.map((s, i) => (
              <span
                key={s.id}
                className={`h-1.5 rounded-full transition-all ${
                  i === index ? "w-4 bg-sky-600" : i < index ? "w-1.5 bg-sky-300" : "w-1.5 bg-slate-200"
                }`}
              />
            ))}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {!isFirst && !isLast && (
              <button
                type="button"
                onClick={() => move(-1)}
                className="rounded-xl px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
              >
                {t.back}
              </button>
            )}
            <button
              ref={nextRef}
              type="button"
              onClick={() => (isLast ? end() : move(1))}
              className="rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-sky-700 active:scale-[0.98]"
            >
              {isFirst ? t.start : isLast ? t.finish : t.next}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** "Take the tour", for the account menus. */
export function TakeTourButton({ label, className }: { label: string; className?: string }) {
  return (
    <button type="button" onClick={() => window.dispatchEvent(new Event(START_TOUR_EVENT))} className={className}>
      {label}
    </button>
  );
}
