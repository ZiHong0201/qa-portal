// The moving layer behind a page: snowflakes, petals, sparks, or the admin's
// own pictures, each with its own column, speed, sway and turn, so it never
// reads as a grid. Plain CSS, no script. With reduced motion the pieces stay
// where they are, scattered.

import type { Move } from "@/lib/seasons";

/** What a drawn piece looks like: an SVG group about `box` units across. */
export type Piece = { art: React.ReactNode; box: number; /** Relative size. */ scale?: number };

// A small seeded generator (mulberry32): the scatter looks random but comes
// out the same on the server and in the browser, so nothing jumps when the
// page wakes up.
export function seeded(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Travel is a transform rather than `top`, so a cheap phone's graphics chip
// does the work and scrolling stays smooth. The distance covers the screen,
// or a login panel taller than a phone held sideways.
const CSS = `
@keyframes festive-fall { from { transform: translateY(0); } to { transform: translateY(var(--festive-drop)); } }
@keyframes festive-rise { from { transform: translateY(var(--festive-drop)); } to { transform: translateY(0); } }
@keyframes festive-sway { from { transform: translateX(calc(var(--sway) * -1)) rotate(calc(var(--rock) * -1)); } to { transform: translateX(var(--sway)) rotate(var(--rock)); } }
@keyframes festive-spin { to { transform: rotate(var(--spin)); } }
@keyframes festive-flicker { 0%, 100% { transform: scale(1, 1); } 30% { transform: scale(.94, 1.07); } 55% { transform: scale(1.04, .95); } 80% { transform: scale(.97, 1.04); } }
@keyframes festive-swing { from { transform: rotate(-3deg); } to { transform: rotate(3deg); } }
.festive-layer { --festive-drop: max(116vh, 1000px); }
.festive-preview .festive-layer { --festive-drop: 260px; }
.festive-piece { position: absolute; }
.festive-fall { top: -8vh; animation: festive-fall var(--time) linear var(--delay) infinite; }
.festive-rise { top: -8vh; animation: festive-rise var(--time) linear var(--delay) infinite; }
.festive-sway { display: block; animation: festive-sway var(--sway-time) ease-in-out var(--delay) infinite alternate; }
.festive-spin { display: block; animation: festive-spin var(--time) linear var(--delay) infinite; }
.festive-flame { animation: festive-flicker 1.9s ease-in-out infinite; }
.festive-swing { transform-origin: top center; animation: festive-swing 4.5s ease-in-out infinite alternate; }
@media (prefers-reduced-motion: reduce) {
  .festive-fall, .festive-rise { top: var(--rest); }
  .festive-fall, .festive-rise, .festive-sway, .festive-spin, .festive-flame, .festive-swing { animation: none; }
}
`;

/** The animations every festive drawing shares; once per page is enough. */
export function FestiveStyles() {
  return <style>{CSS}</style>;
}

type Spot = {
  left: number;
  top: number;
  size: number;
  time: number;
  delay: number;
  sway: number;
  swayTime: number;
  spin: number;
  opacity: number;
};

function scatter(count: number, move: Move, seed: number, [min, max]: [number, number], [faint, strong]: [number, number]): Spot[] {
  const r = seeded(seed);
  return Array.from({ length: count }, (_, i) => {
    const time = (move === "rise" ? 14 : 12) + r() * 13;
    // Falling pieces take a column each and wander from it. Fixed ones are
    // spread down the page and kept mostly to its sides, clear of the text.
    const x = r();
    const column = ((i + 0.15 + x * 0.7) / count) * 100;
    const side = r() < 0.5 ? 2 + x * 15 : 83 + x * 15;
    return {
      left: move !== "fixed" ? column : i % 4 === 3 ? 20 + x * 60 : side,
      top: ((i + r()) / count) * 100,
      size: Math.round(min + r() ** 1.5 * (max - min)),
      time,
      delay: -r() * time,
      sway: move === "fixed" ? 3 + r() * 4 : 10 + r() * 26,
      swayTime: 3 + r() * 4,
      spin: (r() < 0.5 ? -1 : 1) * (120 + r() * 240),
      opacity: faint + r() * (strong - faint),
    };
  });
}

/**
 * `pieces` are drawn unless there are `pictures`, which then take their place.
 * A picture rocks from side to side instead of turning over, so a face or a
 * word is never upside down.
 */
export function Scatter({
  pieces,
  pictures = [],
  move,
  seed,
  count,
  size,
  opacity,
  color,
}: {
  pieces: Piece[];
  pictures?: string[];
  move: Move;
  seed: number;
  count: number;
  /** Smallest and largest, in px. */
  size: [number, number];
  opacity: [number, number];
  /** For drawings in the current colour. */
  color?: string;
}) {
  const own = pictures.length > 0;
  if (!own && pieces.length === 0) return null;
  // Pictures carry more detail than a snowflake: larger and fewer, and held
  // back enough that a line of text over one still reads.
  const spots = own
    ? scatter(Math.min(count, 18), move, seed, [26, 46], opacity)
    : scatter(count, move, seed, size, opacity);
  const outer = move === "fixed" ? "" : move === "rise" ? "festive-rise" : "festive-fall";
  return (
    <div className="festive-layer absolute inset-0 overflow-hidden" style={{ color }}>
      {spots.map((s, i) => {
        const piece = own ? null : pieces[i % pieces.length];
        const px = Math.round(s.size * (piece?.scale ?? 1));
        const turns = !own && move !== "fixed";
        return (
          <span
            key={i}
            className={`festive-piece ${outer}`}
            style={
              {
                left: `${s.left}%`,
                top: move === "fixed" ? `${s.top}%` : undefined,
                marginLeft: -px / 2,
                opacity: s.opacity,
                "--rest": `${s.top}%`,
                "--time": `${s.time}s`,
                "--delay": `${s.delay}s`,
                "--sway": `${s.sway}px`,
                "--sway-time": `${s.swayTime}s`,
                "--spin": `${s.spin}deg`,
                "--rock": own ? "14deg" : move === "fixed" ? "6deg" : "0deg",
              } as React.CSSProperties
            }
          >
            <span className="festive-sway">
              {own ? (
                // eslint-disable-next-line @next/next/no-img-element -- already shrunk to a small square when uploaded
                <img src={pictures[i % pictures.length]} alt="" width={px} height={px} className="block object-contain" style={{ width: px, height: px }} />
              ) : (
                <svg
                  viewBox={`${-piece!.box / 2} ${-piece!.box / 2} ${piece!.box} ${piece!.box}`}
                  width={px}
                  height={px}
                  className={turns ? "festive-spin" : "block"}
                >
                  {piece!.art}
                </svg>
              )}
            </span>
          </span>
        );
      })}
    </div>
  );
}
