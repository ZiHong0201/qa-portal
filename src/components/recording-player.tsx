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
/** How long the controls stay up when left alone. */
const CONTROLS_MS = 6_000;
/** How long the whole frame can be clicked after a click on the controls, for the menus that open over the picture. */
const MENU_MS = 10_000;
/** From the click that starts the video to its controls being hidden. */
const SETTLE_MS = 2_500;
/** A tap this soon after that click may mean the video never started, so it uncovers the frame again. */
const RETRY_MS = 10_000;
/** How far the frame reaches past the picture, above and below, while its controls are hidden. */
const OVERSCAN_PX = 400;
/** The least height Drive's player is laid out at with a mouse; a smaller one cuts its buttons off. */
const MIN_FRAME_PX = 300;
/**
 * On a phone or tablet Drive's buttons are made for fingers and stacked in two
 * rows, which crowds the picture. The frame is laid out larger than the picture
 * and shrunk onto it, so they come out at this share of their size.
 */
const TOUCH_SCALE = 0.6;
/** But never laid out narrower than this, so on a phone held upright they come out smaller still. */
const TOUCH_MIN_WIDTH_PX = 818;
/**
 * And made taller than the picture where that would be less tall than this, so
 * the buttons have as much room upright as sideways. The area's own height,
 * further down, leaves room for it: 700 * 0.6 = 420px, and 700 / 818 = 85.6%.
 */
const TOUCH_MIN_HEIGHT_PX = 700;
/** The top of that frame, which holds the time bar. */
const TOUCH_TOP_PX = 110;
/** How much of its bottom can hold the two rows of buttons, which sit further apart the taller it is. */
const touchControlsPx = (frameHeight: number) => frameHeight * 0.6 - 60;
/** On an iPhone the time bar runs along the top of that frame, and ends this far down: nothing of ours may lie above it. */
const TIME_BAR_END_PX = 27;
/** Where the logo goes, in the frame's own pixels: over the whole of Drive's icon, or below the time bar that runs behind it. */
const LOGO = { top: 6, right: 10, size: 52 };
const LOGO_BELOW_BAR = { top: TIME_BAR_END_PX, right: 16, size: 40 };

/**
 * - start: nothing over the frame, so its own play button can be pressed
 * - hidden: only the picture
 * - shown: Drive's controls; a tap on the picture between or above them hides them
 * - menu: a control was pressed, so nothing covers the menu it may have opened
 */
type Controls = "start" | "hidden" | "shown" | "menu";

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
 * the frame away. Nor can it hide Drive's controls, which stay up once tapped:
 * instead the frame is made taller than the picture, so that they and the
 * "open in a new window" button at its top fall outside what is shown.
 */
export function RecordingPlayer({
  src,
  title,
  watermark,
  logo,
  logoutTo,
}: {
  /** The portal's own address for the video, never Drive's. */
  src: string;
  title: string;
  watermark: string;
  /** The centre's logo, a square image; null leaves its spot black. */
  logo: string | null;
  /** Where logging out lands. Null for staff trying it out: nobody is logged out. */
  logoutTo: string | null;
}) {
  const t = rewardsText[useUiLang()].gift;
  const box = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const tapButton = useRef<HTMLButtonElement>(null);
  const watch = useRef<WatchState>(startWatching());

  const [phase, setPhase] = useState<WatchState["phase"]>("watching");
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [spot, setSpot] = useState({ x: 50, y: 12 });
  const [buttonSpot, setButtonSpot] = useState({ x: 50, y: 60 });
  const [controls, setControls] = useState<Controls>("start");
  // The size of what is shown and how the frame is scaled onto it; null until measured.
  const [fit, setFit] = useState<{ width: number; height: number; scale: number; touch: boolean; above: number } | null>(null);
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

  // The largest 16:9 picture that fits.
  useEffect(() => {
    const el = area.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const touch = window.matchMedia("(pointer: coarse)").matches;
    const observer = new ResizeObserver(([entry]) => {
      const { width: w, height: h } = entry.contentRect;
      if (w === 0 || h === 0) return;
      const picture = Math.min(h, (w * 9) / 16);
      const width = (picture * 16) / 9;
      const scale = touch ? Math.min(TOUCH_SCALE, width / TOUCH_MIN_WIDTH_PX) : Math.min(1, picture / MIN_FRAME_PX);
      const height = touch ? Math.min(h, Math.max(picture, TOUCH_MIN_HEIGHT_PX * scale)) : picture;
      setFit({ width, height, scale, touch, above: (h - height) / 2 });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Drive's controls. A clear layer over the picture takes taps, so one shows
  // the controls and the next hides them, and a right click lands on the
  // portal's page and not in Drive's. Taps inside the frame are only noticed as
  // the focus moving there, so it is brought back afterwards for the next one -
  // and because keys pressed inside the frame never reach this page.
  const controlsNow = useRef<Controls>("start");
  const changeAt = useRef(Infinity);
  const startedAt = useRef(0);
  const mouseInFrame = useRef(false);
  const showControls = useCallback((next: Controls, forMs = Infinity) => {
    controlsNow.current = next;
    changeAt.current = Date.now() + forMs;
    setControls(next);
  }, []);
  useEffect(() => {
    let wasInside = false;
    const timer = setInterval(() => {
      const now = Date.now();
      const inside = frame.current !== null && document.activeElement === frame.current;
      if (inside && !wasInside) {
        if (controlsNow.current === "start") {
          startedAt.current = now;
          changeAt.current = now + SETTLE_MS;
        } else {
          showControls("menu", MENU_MS);
        }
      }
      wasInside = inside;
      if (now < changeAt.current) return;
      if (mouseInFrame.current && controlsNow.current !== "start") {
        changeAt.current = now + 1_000;
        return;
      }
      showControls("hidden");
      mouseInFrame.current = false;
      if (inside) {
        box.current?.focus({ preventScroll: true });
        wasInside = false;
      }
    }, 250);
    return () => clearInterval(timer);
  }, [showControls]);

  function tapPicture() {
    if (controlsNow.current === "shown") showControls("hidden");
    else if (Date.now() - startedAt.current < RETRY_MS) showControls("start");
    else showControls("shown", CONTROLS_MS);
  }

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
  const scale = fit?.scale ?? 1;
  const overscan = controls === "hidden" ? OVERSCAN_PX : 0;
  const logoSpot = fit?.touch && controls !== "start" ? LOGO_BELOW_BAR : LOGO;
  // Above the picture when there is room there, else below the time bar.
  const exitTop = fit?.touch && fit.above < 48 ? fit.above + (TIME_BAR_END_PX + 18) * scale : 8;

  return (
    <div
      ref={box}
      tabIndex={-1}
      className={`@container flex flex-col overflow-hidden bg-black outline-none select-none ${fills ? "fixed inset-0 z-[1000]" : "relative rounded-lg"}`}
    >
      <div
        ref={area}
        className={`relative flex w-full items-center justify-center overflow-hidden ${big ? "min-h-0 flex-1" : "aspect-video pointer-coarse:h-[max(56.25cqw,min(420px,85.6cqw))]"}`}
      >
        {phase !== "out" && (
          <div className="relative overflow-hidden" style={fit ? { width: fit.width, height: fit.height } : { width: "100%", height: "100%" }}>
            <p className="absolute inset-0 flex items-center justify-center text-sm text-white/80">{t.loadingVideo}</p>
            {/* No pop-ups, so Drive's "open in a new window" button goes nowhere;
              no full screen or picture-in-picture of its own, which would leave
              the watermark and the checks behind. */}
            <iframe
              ref={frame}
              src={src}
              title={title}
              allow="autoplay; encrypted-media; fullscreen 'none'; picture-in-picture 'none'"
              sandbox="allow-scripts allow-same-origin"
              referrerPolicy="no-referrer"
              inert={phase === "checking"}
              onPointerEnter={(e) => {
                mouseInFrame.current = e.pointerType === "mouse";
              }}
              onPointerLeave={() => {
                mouseInFrame.current = false;
              }}
              className="absolute left-0 max-w-none origin-top-left border-0"
              style={{
                top: -overscan * scale,
                width: `${100 / scale}%`,
                height: `calc(${100 / scale}% + ${2 * overscan}px)`,
                transform: `scale(${scale})`,
              }}
            />
            {/* The centre's logo, on a solid square: hides that button, and takes
              its taps, while the top of the frame is in view. */}
            {controls !== "hidden" && (
              <div
                className={`absolute overflow-hidden rounded-md ${logo ? "bg-white" : "bg-black"}`}
                style={{
                  top: logoSpot.top * scale,
                  right: logoSpot.right * scale,
                  width: logoSpot.size * scale,
                  height: logoSpot.size * scale,
                }}
              >
                {logo && (
                  // eslint-disable-next-line @next/next/no-img-element -- a small file of the portal's own
                  <img src={logo} alt="" draggable={false} className="h-full w-full object-contain" />
                )}
              </div>
            )}
            {(controls === "hidden" || controls === "shown") && (
              <div
                className="absolute inset-x-0"
                style={
                  controls === "hidden"
                    ? { top: 0, bottom: 0 }
                    : fit?.touch
                      ? { top: TOUCH_TOP_PX * scale, bottom: touchControlsPx(fit.height / scale) * scale }
                      : { top: 0, bottom: CONTROLS_PX * scale }
                }
                onClick={tapPicture}
              />
            )}
            {/* The picture itself: with a taller frame, the name must not wander off it. */}
            <div className="pointer-events-none absolute inset-x-0 top-1/2 aspect-video -translate-y-1/2">
              <p
                aria-hidden
                className="absolute max-w-full truncate px-2 text-sm font-semibold text-white/25 transition-[left,top,transform] ease-linear [text-shadow:0_0_2px_rgb(0_0_0/0.35)] sm:text-base"
                style={{
                  left: `${spot.x}%`,
                  top: `${spot.y}%`,
                  transform: `translate(-${spot.x}%, -${spot.y}%)`,
                  transitionDuration: `${WATERMARK_MOVE_MS}ms`,
                }}
              >
                {watermark}
              </p>
            </div>
          </div>
        )}

        {/* In full screen there is nothing but the picture until it is tapped. */}
        {big && !(controls === "hidden" && phase === "watching") && (
          <button
            type="button"
            onClick={toggleFull}
            style={{ top: exitTop }}
            className="absolute left-2 z-10 rounded-md border border-gray-600 bg-gray-900 px-3 py-1.5 text-xs text-white hover:bg-gray-800"
          >
            {t.exitFullScreen}
          </button>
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

      {!big && (
        <div className="flex shrink-0 items-center justify-between gap-3 bg-gray-900 px-3 py-2 text-xs text-white">
          <span className="opacity-85">{t.playerNote}</span>
          <button
            type="button"
            onClick={toggleFull}
            className="shrink-0 rounded-md border border-gray-600 px-3 py-1.5 hover:bg-gray-800"
          >
            {t.fullScreen}
          </button>
        </div>
      )}
    </div>
  );
}
