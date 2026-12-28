// Writes src/app/theme-dark.css: the night theme, made by remapping
// Tailwind's own colour scales rather than by adding dark: variants to every
// component. Under html[data-theme="dark"] each light shade takes a dark
// value and each dark shade a light one, everywhere at once.
//
// Night is charcoal grey, not navy. Every grey family (gray, slate, stone...)
// is drawn from one pure grey ramp, so no blue or brown creeps in. Pale
// colour tints - the sky-50 card, the amber-100 badge - become grey with a
// hint of their colour rather than a deep saturated block. Deep colour
// shades used as text become their pale twins, so links and labels stay
// readable. As fills - buttons, badges, bars - 400-600 are the same day and
// night; as text, 500 and 600 have their own colour for each (see "Readable
// middle shades" below).
//
// Re-run after upgrading Tailwind: node scripts/generate-dark-theme.mjs
import fs from "fs";

const theme = fs.readFileSync("node_modules/tailwindcss/theme.css", "utf8");
const value = {};
for (const m of theme.matchAll(/--color-([a-z]+)-(\d+):\s*([^;]+);/g)) {
  (value[m[1]] ??= {})[m[2]] = m[3].trim();
}

const NEUTRALS = new Set(["slate", "gray", "zinc", "neutral", "stone", "mauve", "olive", "mist", "taupe"]);
const FULL = [["50", "950"], ["100", "900"], ["200", "800"], ["300", "700"], ["400", "600"]];
const TINTS = FULL.slice(0, 4);

// The night greys, by lightness (pure grey, no hue). Low shades are the
// surfaces and lines; high shades are the text. The page itself is 17% and
// a card (bg-white) 21% - see --background and --surface in globals.css.
const GREY = {
  50: 24, 100: 27, 200: 33, 300: 42, 400: 56, 500: 64,
  600: 72, 700: 82, 800: 89, 900: 94, 950: 97,
};
const grey = (l) => `oklch(${l}% 0 0)`;

// A pale tint at night: its deep twin mixed into the grey at that level.
const TINT_MIX = { 50: ["900", 22], 100: ["900", 32], 200: ["800", 40], 300: ["700", 50] };

const lines = [];
for (const [hue, shades] of Object.entries(value)) {
  if (NEUTRALS.has(hue)) {
    for (const [shade, l] of Object.entries(GREY)) {
      if (shades[shade]) lines.push(`  --color-${hue}-${shade}: ${grey(l)};`);
    }
    continue;
  }
  for (const [a, b] of TINTS) {
    if (!shades[a] || !shades[b]) continue;
    const [deep, pct] = TINT_MIX[a];
    lines.push(
      `  --color-${hue}-${a}: color-mix(in oklab, ${shades[deep]} ${pct}%, ${grey(GREY[a])});`,
      `  --color-${hue}-${b}: ${shades[a]};`
    );
  }
}

// Deep shades used as a fill - a button, a banner, a gradient panel - carry
// white text, so as fills they keep their own colour; only deep text and
// borders turn light. Without this, bg-sky-700 and to-indigo-700 went pale
// under their white writing.
const DEEP = ["700", "800", "900", "950"];
const FILL_GREY = { 700: 40, 800: 34, 900: 29, 950: 25 };
const esc = (c) => c.replace(/:/g, "\\:");
const fills = [];
for (const [hue, shades] of Object.entries(value)) {
  for (const shade of DEEP) {
    if (!shades[shade]) continue;
    // Grey fills (a dark button) become charcoal; colour fills keep their colour.
    const v = NEUTRALS.has(hue) ? grey(FILL_GREY[shade]) : shades[shade];
    const name = `${hue}-${shade}`;
    fills.push(
      `html[data-theme="dark"] :is(.bg-${name}, .${esc("hover:bg-" + name)}:hover) { background-color: ${v}; }`,
      `html[data-theme="dark"] .from-${name} { --tw-gradient-from: ${v}; }`,
      `html[data-theme="dark"] .via-${name} { --tw-gradient-via: ${v}; }`,
      `html[data-theme="dark"] .to-${name} { --tw-gradient-to: ${v}; }`
    );
  }
}

// See-through deep fills - the dim behind a sheet (bg-slate-900/40) - also
// keep their colour. Tailwind only builds the opacities the code uses, so
// read those from the source.
function* sourceFiles(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = `${dir}/${e.name}`;
    if (e.isDirectory()) yield* sourceFiles(p);
    else if (/\.(tsx?|css)$/.test(e.name)) yield p;
  }
}
const seeThrough = new Set();
for (const file of sourceFiles("src")) {
  for (const m of fs.readFileSync(file, "utf8").matchAll(/\bbg-([a-z]+)-(700|800|900|950)\/(\d+)\b/g)) {
    if (value[m[1]]?.[m[2]]) seeThrough.add(`${m[1]}-${m[2]}/${m[3]}`);
  }
}
for (const c of [...seeThrough].sort()) {
  const [name, pct] = c.split("/");
  const [hue, shade] = name.split("-");
  fills.push(
    `html[data-theme="dark"] .bg-${name}\\/${pct} { background-color: color-mix(in oklab, ${NEUTRALS.has(hue) ? grey(FILL_GREY[shade]) : value[hue][shade]} ${pct}%, transparent); }`
  );
}

// A block written with white text - a coloured banner, the check-in card,
// the live-quiz screen - is its own colour scheme already, and reads the same
// by night as by day. Inside one, the day palette comes back: its pale text
// (text-sky-100...) stays pale and its white buttons stay white.
const day = [];
for (const [hue, shades] of Object.entries(value)) {
  for (const [a, b] of NEUTRALS.has(hue) ? FULL : TINTS) {
    if (!shades[a] || !shades[b]) continue;
    day.push(`  --color-${hue}-${a}: ${shades[a]};`, `  --color-${hue}-${b}: ${shades[b]};`);
  }
}

// ---------------------------------------------------------------------------
// Readable middle shades, day and night.
//
// Tailwind's 500 and 600 are too pale to write with, or to write on in white:
// sky-600 gives 4.0:1 against white, emerald-600 3.7:1, gray-400 2.6:1, where
// small text needs 4.5:1 (WCAG 2.2, 1.4.3). One colour also cannot be both a
// link on a white card and the same link on a charcoal one. So:
//  - fills: each 600 is darkened just enough to carry white text;
//  - text: 500 and 600 (and grey 400) get their own colours, darkened by day
//    and lightened by night just enough to read on every ground they meet:
//    cards, the page, pale tints, and the festive washes behind a page.
// Each keeps its hue, so a blue link is still that blue.
const AA = 4.55;
const oklab = (c) => {
  const m = /^color-mix\(in oklab, (oklch\([^)]*\)) ([\d.]+)%, (oklch\([^)]*\))\)$/.exec(c);
  if (m) {
    const [a, b, p] = [oklab(m[1]), oklab(m[3]), m[2] / 100];
    return a.map((v, i) => v * p + b[i] * (1 - p));
  }
  const [l, chroma, hue] = c.match(/[\d.]+/g).map(Number);
  const h = (hue * Math.PI) / 180;
  return [l / 100, chroma * Math.cos(h), chroma * Math.sin(h)];
};
// Linear sRGB, clipped to what a screen can show.
const linear = ([L, a, b]) => {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((v) => Math.min(1, Math.max(0, v)));
};
const toLinear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const toGamma = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
const lum = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const contrast = (x, y) => (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
const lumOf = (c) => lum(linear(oklab(c)));
/** A see-through wash (0-255 rgb, opacity) over a colour, as a browser paints it. */
const washed = (c, rgb, alpha) =>
  lum(linear(oklab(c)).map((v, i) => toLinear((rgb[i] / 255) * alpha + toGamma(v) * (1 - alpha))));

// The strongest wash of each festive design (components/festive/designs.tsx).
const WASHES = [
  [[56, 189, 248], 0.14], [[129, 140, 248], 0.13], [[244, 63, 94], 0.16],
  [[16, 185, 129], 0.17], [[37, 99, 235], 0.14], [[168, 85, 247], 0.16],
];
const WHITE = "oklch(100% 0 0)";

/** `color` moved in lightness, and only as far as it must, until it reads on every ground. */
function readable(color, grounds, step) {
  const [l, c, h] = color.match(/[\d.]+/g).map(Number);
  let light = l;
  const at = () => `oklch(${+light.toFixed(1)}% ${c} ${h ?? 0})`;
  while (light > 0 && light < 100 && grounds.some((g) => contrast(lumOf(at()), g) < AA)) light += step;
  return at();
}

const theme2 = [];
const nightText = [];
const dayText = [];
for (const [hue, shades] of Object.entries(value)) {
  const neutral = NEUTRALS.has(hue);
  if (!neutral && shades[600]) {
    theme2.push(`  --color-${hue}-600: ${readable(shades[600], [lumOf(WHITE)], -0.1)};`);
  }
  const pale = value.gray[50];
  const dayGrounds = [
    lumOf(WHITE), lumOf(pale), lumOf(shades[50]),
    ...(neutral ? [lumOf(shades[100])] : []),
    ...WASHES.map(([rgb, alpha]) => washed(pale, rgb, alpha)),
  ];
  const night = (shade) =>
    neutral ? grey(GREY[shade]) : `color-mix(in oklab, ${shades[TINT_MIX[shade][0]]} ${TINT_MIX[shade][1]}%, ${grey(GREY[shade])})`;
  // By night the washes are laid at 60% of their strength.
  const nightGrounds = [
    lumOf(grey(17)), lumOf(grey(21)), lumOf(night(50)), lumOf(night(100)),
    ...WASHES.map(([rgb, alpha]) => washed(grey(GREY[50]), rgb, alpha * 0.6)),
  ];
  for (const shade of neutral ? ["400", "500"] : ["500", "600"]) {
    if (!shades[shade]) continue;
    const byDay = readable(shades[shade], dayGrounds, -0.1);
    const byNight = readable(neutral ? grey(GREY[shade]) : shades[400], nightGrounds, 0.1);
    theme2.push(`  --text-color-${hue}-${shade}: ${byDay};`);
    nightText.push(`  --text-color-${hue}-${shade}: ${byNight};`);
    dayText.push(`  --text-color-${hue}-${shade}: ${byDay};`);
  }
}

const css = `/* Generated by scripts/generate-dark-theme.mjs - edit that, not this. */
@theme {
${theme2.join("\n")}
}

html[data-theme="dark"] {
${lines.join("\n")}
${nightText.join("\n")}
}

${fills.join("\n")}

html[data-theme="dark"] .text-white {
${day.join("\n")}
${dayText.join("\n")}
}
html[data-theme="dark"] .text-white :is(.bg-white, .${esc("hover:bg-white")}:hover) {
  background-color: #fff;
}
`;
fs.writeFileSync("src/app/theme-dark.css", css);
console.log(`wrote ${lines.length} colour swaps`);
