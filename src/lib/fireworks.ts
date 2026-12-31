// A short fireworks show on a canvas. Where every spark is at a given moment
// is worked out from the clock alone, so a slow phone drops frames rather than
// falling behind, and one shell is drawn with three strokes however many sparks
// it has.

export const SHOW_MS = 6500;
/** The moment drawn for someone who has asked for less motion. */
export const STILL_MS = 3050;
const FADE_IN_MS = 350;
const FADE_OUT_MS = 900;

const RISE_MS = 750;
const LIFE_MS = 1900;

const COLOURS = ["#ffd166", "#ff6b81", "#5ce1e6", "#b794ff", "#7bed9f", "#ff9f43", "#ffffff"];

type Spark = { cos: number; sin: number; speed: number };
type Shell = {
  /** When it leaves the ground, in ms from the start. */
  at: number;
  /** Where it bursts, as a share of the screen, and how far it leans on the way up. */
  x: number;
  y: number;
  lean: number;
  /** How wide it opens, as a share of the screen's shorter side. */
  reach: number;
  colour: string;
  inner: string;
  sparks: Spark[];
};

/** The shells of one show: a few to open, then closer together to the end. */
export function makeShow(width: number, random: () => number = Math.random): Shell[] {
  const count = width < 640 ? 10 : 14;
  // The last one must have burst and faded before the show does.
  const last = SHOW_MS - RISE_MS - LIFE_MS + 250;
  return Array.from({ length: count }, (_, i) => {
    const ring = i % 4 === 2;
    const n = ring ? 36 : 84;
    // Left, right and middle in turn, so no two in a row overlap.
    const third = [0.22, 0.78, 0.5][i % 3];
    const colour = COLOURS[(i * 3 + Math.floor(random() * 2)) % COLOURS.length];
    return {
      at: last * (i / (count - 1)) ** 0.8,
      x: third + (random() - 0.5) * 0.22,
      y: 0.14 + random() * 0.3,
      lean: (random() - 0.5) * 0.08,
      reach: 0.28 + random() * 0.14,
      colour,
      inner: colour === "#ffffff" ? "#ffd166" : "#ffffff",
      sparks: Array.from({ length: n }, (_, k) => {
        const angle = ((k + random() * 0.7) / n) * Math.PI * 2;
        return {
          cos: Math.cos(angle),
          sin: Math.sin(angle),
          speed: ring ? 0.94 + random() * 0.06 : 0.12 + 0.88 * random() ** 0.7,
        };
      }),
    };
  });
}

const clamp = (v: number) => Math.min(1, Math.max(0, v));

/** How strongly the whole show stands over the page at `t`: in at the start, out at the end. */
export function showOpacity(t: number): number {
  return Math.min(clamp(t / FADE_IN_MS), clamp((SHOW_MS - t) / FADE_OUT_MS));
}

/** Draws the show as it is at `t` ms, on a canvas `w` by `h`. */
export function drawShow(ctx: CanvasRenderingContext2D, w: number, h: number, shells: Shell[], t: number): void {
  ctx.clearRect(0, 0, w, h);
  ctx.lineCap = "round";
  const side = Math.min(w, h);
  const thick = Math.max(1.7, side / 280);

  for (const s of shells) {
    const age = t - s.at;
    if (age < 0 || age > RISE_MS + LIFE_MS) continue;
    const x = s.x * w;
    const y = s.y * h;

    if (age < RISE_MS) {
      // On the way up: slowing as it climbs, with a short tail.
      const height = (a: number) => 1 - (1 - clamp(a / RISE_MS)) ** 2;
      const at = (a: number): [number, number] => {
        const up = height(a);
        return [x - s.lean * w * (1 - up), h + (y - h) * up];
      };
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = "#ffe8b0";
      ctx.lineWidth = thick;
      ctx.beginPath();
      ctx.moveTo(...at(age - 90));
      ctx.lineTo(...at(age));
      ctx.stroke();
      continue;
    }

    const life = (age - RISE_MS) / LIFE_MS;
    // Thrown out fast, held back by the air, then sinking.
    const out = (l: number) => (1 - Math.exp(-4.2 * l)) * s.reach * side;
    const sink = (l: number) => 0.16 * side * l * l;
    const back = Math.max(0, life - 0.09 - life * 0.12);
    const [r0, r1, d0, d1] = [out(back), out(life), sink(back), sink(life)];
    const fade = 1 - clamp((life - 0.45) / 0.55);

    const stroke = (colour: string, width: number, alpha: number, from: number) => {
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = colour;
      ctx.lineWidth = width;
      ctx.beginPath();
      s.sparks.forEach((p, k) => {
        // Going out, the sparks twinkle rather than all dimming together.
        if (life > 0.55 && (k * 7 + Math.floor(age / 90)) % 5 < 2) return;
        const a = r0 + (r1 - r0) * from;
        const d = d0 + (d1 - d0) * from;
        ctx.moveTo(x + p.cos * p.speed * a, y + p.sin * p.speed * a + d);
        ctx.lineTo(x + p.cos * p.speed * r1, y + p.sin * p.speed * r1 + d1);
      });
      ctx.stroke();
    };
    // The flash of the burst itself.
    if (life < 0.12) {
      ctx.globalAlpha = 0.5 * (1 - life / 0.12);
      ctx.fillStyle = s.colour;
      ctx.beginPath();
      ctx.arc(x, y, side * (0.05 + life * 0.7), 0, Math.PI * 2);
      ctx.fill();
    }
    // A wide faint stroke for the glow, the colour, and a bright tip.
    stroke(s.colour, thick * 3.4, 0.25 * fade, 0);
    stroke(s.colour, thick, fade, 0);
    stroke(s.inner, thick * 0.9, fade, 0.8);
  }
  ctx.globalAlpha = 1;
}
