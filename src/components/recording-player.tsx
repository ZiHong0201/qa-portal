"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useUiLang } from "@/components/ui-language";
import { rewardsText } from "@/lib/text/rewards";
import { startWatching, tapWatch, tickWatch, type WatchState } from "@/lib/watch-checks";

const LOG_OUT_PATH = "/api/recordings/log-out";
/** How often the watermark sets off for a new spot; it glides there meanwhile. */
const WATERMARK_MOVE_MS = 6_000;
/** Height of the strip at the bottom of Drive's player that holds its controls. */
const CONTROLS_PX = 120;
/** How long the video itself can be clicked after a click on the shield or the controls. */
const LIFT_MS = 8_000;

/** Logs out and stays on the page, which says why before the student leaves it. */
async function logOutNow(to: string): Promise<void> {
  const body = new FormData();
  body.set("to", to);
  // No connection: the "Log in again" button logs out once more on the way.
  await fetch(LOG_OUT_PATH, { method: "POST", body, keepalive: true }).catch(() => {});
}

const anywhere = () => ({ x: Math.random() * 100, y: Math.random() * 100 });

/**
 * A class recording, in Drive's player with the portal's own things on top:
 * the student's name moving across it, and an "I'm still watching" check every
 * few minutes that logs out whoever does not tap.
 *
 * What it is for, honestly: it puts off casual saving and sharing, and puts a
 * name on whatever is recorded. It cannot stop a screen recorder or a second
 * phone, and someone who knows their way around a browser can get past it.
 *
 * The frame is another site's, so the page cannot pause the video or tell
 * whether it is playing. A check therefore covers it, and a missed one takes
 * the frame away.
 */
export function RecordingPlayer({
  src,
  title,
  watermark,
  logoutTo,
}: {
  /** The portal's own address for the video, never Drive's. */
  src: string;
  title: string;
  watermark: string;
  /** Where logging out lands. Null for staff trying it out: nobody is logged out. */
  logoutTo: string | null;
}) {
  const t = rewardsText[useUiLang()].gift;
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const tapButton = useRef<HTMLButtonElement>(null);
  const watch = useRef<WatchState>(startWatching());

  const [phase, setPhase] = useState<WatchState["phase"]>("watching");
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [spot, setSpot] = useState({ x: 50, y: 12 });
  const [buttonSpot, setButtonSpot] = useState({ x: 50, y: 60 });
  const [shielded, setShielded] = useState(false);
  const [isFull, setIsFull] = useState(false);
  // iPhones have no full screen for anything but a bare video, which would
  // leave the watermark behind. The box fills the page there instead.
  const [fills, setFills] = useState(false);

  // Time watched, and the checks.
  useEffect(() => {
    let last = Date.now();
    const timer = setInterval(() => {
      const now = Date.now();
      const before = watch.current.phase;
      const next = tickWatch(watch.current, now - last);
      last = now;
      watch.current = next;
      if (next.phase === "checking") setSecondsLeft(Math.ceil(next.left / 1000));
      if (next.phase === before) return;
      if (next.phase === "checking") setButtonSpot({ x: 25 + Math.random() * 50, y: 50 + Math.random() * 30 });
      setPhase(next.phase);
      if (next.phase === "out" && logoutTo !== null) void logOutNow(logoutTo);
    }, 250);
    return () => clearInterval(timer);
  }, [logoutTo]);

  useEffect(() => {
    if (phase === "checking") tapButton.current?.focus({ preventScroll: true });
  }, [phase]);

  useEffect(() => {
    const first = setTimeout(() => setSpot(anywhere()), 500);
    const timer = setInterval(() => setSpot(anywhere()), WATERMARK_MOVE_MS);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, []);

  // With a mouse, a clear shield lies over the picture so a right click lands
  // on the portal's page and not in Drive's. Drive's own controls stay
  // uncovered at the bottom, and a click on either lifts the shield for a
  // moment, for the menus that open over the picture. Focus is then brought
  // back too, since keys pressed inside the frame never reach this page.
  const liftedUntil = useRef(0);
  useEffect(() => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    let started = false;
    let wasInside = false;
    const timer = setInterval(() => {
      const now = Date.now();
      const inside = frame.current !== null && document.activeElement === frame.current;
      if (inside && !wasInside) {
        // The first click is the one that starts the video.
        liftedUntil.current = started ? now + LIFT_MS : now;
        started = true;
      }
      wasInside = inside;
      const lifted = !started || now < liftedUntil.current;
      setShielded(!lifted);
      if (inside && !lifted) {
        box.current?.focus({ preventScroll: true });
        wasInside = false;
      }
    }, 250);
    return () => clearInterval(timer);
  }, []);

  // Right click, the developer tools' shortcuts, save, print and view source.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const mod = e.ctrlKey || e.metaKey;
      const tools = mod && (e.shiftKey || e.altKey) && ["KeyI", "KeyJ", "KeyC", "KeyK", "KeyU"].includes(e.code);
      const page = mod && ["KeyS", "KeyU", "KeyP"].includes(e.code);
      if (e.key === "F12" || tools || page) {
        e.preventDefault();
        e.stopPropagation();
      } else if (e.key === "Escape") {
        setFills(false);
      }
    }
    const swallow = (e: Event) => e.preventDefault();
    window.addEventListener("keydown", onKey, true);
    document.addEventListener("contextmenu", swallow);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      document.removeEventListener("contextmenu", swallow);
    };
  }, []);

  useEffect(() => {
    const onChange = () => setIsFull(document.fullscreenElement !== null);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const tap = useCallback(() => {
    watch.current = tapWatch(watch.current, Math.random());
    setPhase(watch.current.phase);
  }, []);

  function restart() {
    watch.current = startWatching();
    setPhase("watching");
  }

  function toggleFull() {
    if (document.fullscreenElement) void document.exitFullscreen();
    else if (fills) setFills(false);
    else if (box.current?.requestFullscreen) box.current.requestFullscreen().catch(() => setFills(true));
    else setFills(true);
  }

  const button = "rounded-md bg-sky-600 px-4 py-2.5 text-base font-medium text-white hover:bg-sky-700";
  const big = isFull || fills;

  return (
    <div
      ref={box}
      tabIndex={-1}
      className={`flex flex-col overflow-hidden bg-black outline-none select-none ${fills ? "fixed inset-0 z-[1000]" : "relative rounded-lg"}`}
    >
      {/* Drive's player is never shorter than 300px: any less, as on a phone held
        upright, and the bottom of its controls is cut off. */}
      <div className={`relative w-full overflow-hidden ${big ? "min-h-0 flex-1" : "aspect-video min-h-[300px]"}`}>
        {phase !== "out" && (
          <>
            <p className="absolute inset-0 flex items-center justify-center text-sm text-gray-400">{t.loadingVideo}</p>
            {/* No pop-ups, so Drive's "open in a new window" button goes nowhere;
              no full screen of its own, which would leave the watermark and the
              checks behind. */}
            <iframe
              ref={frame}
              src={src}
              title={title}
              allow="autoplay; encrypted-media; fullscreen 'none'"
              sandbox="allow-scripts allow-same-origin"
              referrerPolicy="no-referrer"
              inert={phase === "checking"}
              className="absolute inset-0 h-full w-full border-0"
            />
            {/* Over that button, on every device. */}
            <div className="absolute top-0 right-0 h-16 w-20" />
            {shielded && (
              <div
                className="absolute inset-x-0 top-0"
                style={{ bottom: CONTROLS_PX }}
                onPointerDown={(e) => {
                  if (e.button !== 0) return;
                  liftedUntil.current = Date.now() + LIFT_MS;
                  setShielded(false);
                }}
              />
            )}
            <p
              aria-hidden
              className="pointer-events-none absolute max-w-full truncate px-2 text-sm font-semibold text-white/25 transition-[left,top,transform] ease-linear [text-shadow:0_0_2px_rgb(0_0_0/0.35)] sm:text-base"
              style={{
                left: `${spot.x}%`,
                top: `${spot.y}%`,
                transform: `translate(-${spot.x}%, -${spot.y}%)`,
                transitionDuration: `${WATERMARK_MOVE_MS}ms`,
              }}
            >
              {watermark}
            </p>
          </>
        )}

        {phase === "checking" && (
          <div role="alertdialog" aria-label={t.stillWatching} className="absolute inset-0 bg-gray-950 text-center text-white">
            <div className="px-4 pt-[8%]">
              <p className="text-lg font-semibold">{t.stillWatching}</p>
              <p className="mt-1 text-sm text-gray-300">{t.tapWithin(secondsLeft)}</p>
            </div>
            <button
              ref={tapButton}
              type="button"
              onClick={tap}
              className={`${button} absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap`}
              style={{ left: `${buttonSpot.x}%`, top: `${buttonSpot.y}%` }}
            >
              {t.imWatching}
            </button>
          </div>
        )}

        {phase === "out" && (
          <div role="alert" className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-gray-950 p-4 text-center text-white">
            {logoutTo === null ? (
              <>
                <p className="text-lg font-semibold">A student would be logged out now.</p>
                <button type="button" onClick={restart} className={button}>
                  Start again
                </button>
              </>
            ) : (
              <>
                <p className="text-lg font-semibold">{t.loggedOutTitle}</p>
                <p className="text-sm text-gray-300">{t.loggedOutWhy}</p>
                {/* Logs out once more on the way, in case the first try found no connection. */}
                <form method="post" action={LOG_OUT_PATH}>
                  <input type="hidden" name="to" value={logoutTo} />
                  <button type="submit" className={button}>
                    {t.logInAgain}
                  </button>
                </form>
              </>
            )}
          </div>
        )}
      </div>

      <div className="flex shrink-0 items-center justify-between gap-3 bg-gray-900 px-3 py-2 text-xs text-gray-300">
        <span>{t.playerNote}</span>
        <button
          type="button"
          onClick={toggleFull}
          className="shrink-0 rounded-md border border-gray-600 px-3 py-1.5 text-gray-100 hover:bg-gray-800"
        >
          {big ? t.exitFullScreen : t.fullScreen}
        </button>
      </div>
    </div>
  );
}
