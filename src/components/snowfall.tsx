// Snow falling at Christmas (lib/seasons), on the YH Ideal login pages and
// behind the pages inside the portal: six-
// armed flakes of mixed sizes, each with its own column, speed, sway and spin,
// so it never reads as a grid. Plain CSS animation, no script, and behind the
// form (the caller's content sits above it). With reduced motion the flakes
// stay where they are, scattered.

// A small seeded generator (mulberry32): the scatter looks random but comes
// out the same on the server and in the browser, so nothing jumps when the
// page wakes up.
function seeded(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Flake = {
  left: number; // % across
  top: number; // % down, where it rests with reduced motion
  size: number; // px
  fall: number; // seconds top to bottom
  delay: number; // negative: already partway down when the page opens
  sway: number; // px to either side
  swayTime: number; // seconds per sway
  spin: number; // degrees per fall
  opacity: number;
};

const FLAKES: Flake[] = (() => {
  const r = seeded(20261224);
  return Array.from({ length: 34 }, () => {
    const fall = 11 + r() * 13;
    return {
      left: r() * 100,
      top: r() * 100,
      size: Math.round(9 + r() ** 2 * 17),
      fall,
      delay: -r() * fall,
      sway: 10 + r() * 30,
      swayTime: 3 + r() * 4,
      spin: (r() < 0.5 ? -1 : 1) * (120 + r() * 240),
      opacity: 0.35 + r() * 0.5,
    };
  });
})();

// One arm: a spoke with two pairs of side branches. Six of them make a flake.
const ARM = "M0 0V-10M0-6.5L-3-9.5M0-6.5L3-9.5M0-3.5L-2-5.5M0-3.5L2-5.5";

const CSS = `
@keyframes yh-snow-fall { from { top: -6%; } to { top: 104%; } }
@keyframes yh-snow-sway { from { transform: translateX(calc(var(--sway) * -1)); } to { transform: translateX(var(--sway)); } }
@keyframes yh-snow-spin { to { transform: rotate(var(--spin)); } }
.yh-snow-flake { position: absolute; animation: yh-snow-fall var(--fall) linear var(--delay) infinite; }
.yh-snow-flake > span { display: block; animation: yh-snow-sway var(--sway-time) ease-in-out var(--delay) infinite alternate; }
.yh-snow-flake svg { display: block; animation: yh-snow-spin var(--fall) linear var(--delay) infinite; }
@media (prefers-reduced-motion: reduce) {
  .yh-snow-flake, .yh-snow-flake > span, .yh-snow-flake svg { animation: none; }
}
`;

/**
 * `color` is the flakes' colour: white for a dark ground (the login pages'
 * navy), a soft blue-grey for a light one (the pages inside the portal).
 * `className` places the layer; by default it fills its positioned parent.
 */
export function Snowfall({
  color = "white",
  className = "absolute inset-0",
}: {
  color?: string;
  className?: string;
}) {
  return (
    <div aria-hidden className={`pointer-events-none overflow-hidden ${className}`}>
      <style>{CSS}</style>
      {FLAKES.map((f, i) => (
        <span
          key={i}
          className="yh-snow-flake"
          style={
            {
              left: `${f.left}%`,
              top: `${f.top}%`,
              opacity: f.opacity,
              "--fall": `${f.fall}s`,
              "--delay": `${f.delay}s`,
              "--sway": `${f.sway}px`,
              "--sway-time": `${f.swayTime}s`,
              "--spin": `${f.spin}deg`,
            } as React.CSSProperties
          }
        >
          <span>
            <svg
              viewBox="-11 -11 22 22"
              width={f.size}
              height={f.size}
              fill="none"
              stroke={color}
              strokeWidth={1.4}
              strokeLinecap="round"
            >
              {[0, 60, 120, 180, 240, 300].map((a) => (
                <path key={a} d={ARM} transform={`rotate(${a})`} />
              ))}
            </svg>
          </span>
        </span>
      ))}
    </div>
  );
}
