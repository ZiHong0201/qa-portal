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
// readable. Colours keep 400-600 as they are: those are the buttons, badges
// and links, which read well on both backgrounds and carry white text.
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

const css = `/* Generated by scripts/generate-dark-theme.mjs - edit that, not this. */
html[data-theme="dark"] {
${lines.join("\n")}
}

${fills.join("\n")}

html[data-theme="dark"] .text-white {
${day.join("\n")}
}
html[data-theme="dark"] .text-white :is(.bg-white, .${esc("hover:bg-white")}:hover) {
  background-color: #fff;
}
`;
fs.writeFileSync("src/app/theme-dark.css", css);
console.log(`wrote ${lines.length} colour swaps`);
