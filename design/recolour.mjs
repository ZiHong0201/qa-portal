// Free recolours: blank egg -> five element eggs, and each kid -> its shiny rare version.
import sharp from "sharp";
import { PETS } from "./pets.mjs";
const D = "design/pixellab/", W = 64, raw = { raw: { width: W, height: W, channels: 4 } };
const read = (f) => sharp(D + f).ensureAlpha().raw().toBuffer();
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

// highlight, shell, shade, spots, and the mark as text pixels with its own colours
const eggs = {
  earth: ["#EBD3B4", "#C9A27A", "#8F6442", "#A97F58", { a: "#2F6B2B", b: "#7CC243" }, ["..aaa...aaa..", ".abbba.abbba.", "abbbbbababbba", "abbbbbabbbbba", ".aabbbbbbbaa.", "...aabbbaa...", ".....aba.....", ".....aba.....", ".....aba.....", ".....aaa....."]],
  water: ["#E4F6FF", "#8CD0F8", "#3F8CCB", "#66B4E6", { a: "#14588F", b: "#2F9FE0", c: "#D5FBFF" }, [".....a.....", "....aba....", "....aba....", "...abbba...", "..abbbbba..", "..abcbbba..", ".abcbbbbba.", ".abcbbbbba.", ".abbbbbbba.", "..abbbbba..", "...aaaaa..."]],
  fire: ["#FFE0B8", "#FF9A56", "#CF4A20", "#F27A38", { a: "#A3200F", b: "#F2421F", c: "#FFC93D" }, [".....a.....", "....aba....", "....abba...", "..a.abba...", ".abaabbba..", ".abbbbbba.a", "abbbbcbbbab", "abbbccbbbba", "abbcccccbba", ".abbcccbba.", "..aaaaaaa.."]],
  electricity: ["#FFFFFF", "#EAF2FC", "#8DB9E4", "#BFD9F2", { a: "#A86E08", b: "#FFD23F" }, ["....aaaaa.", "...abbbba.", "...abbba..", "..abbba...", "..abbbaaa.", ".abbbbbba.", ".aaaabba..", "...abba...", "...aba....", "..aba.....", "..aa......"]],
  gravity: ["#CDBDF6", "#7E63C9", "#45318B", "#6850B3", { a: "#1F1650", b: "#F3EEFF" }, ["...aaaa...", "..abbba...", ".abbba....", ".abba.....", "abbba.....", "abbba....a", "abbbba..ab", ".abbbbaabb", ".abbbbbbba", "..abbbbba.", "...aaaaa.."]],
};
const spots = [[24, 24], [40, 20], [45, 33], [21, 39], [27, 50], [41, 49]];

const shell = await read("eggs/blank.png");
for (const [e, [hi, mid, low, spot, colours, mark]] of Object.entries(eggs)) {
  const o = Buffer.from(shell), put = (x, y, c) => o.set([...hex(c), 255], (y * W + x) * 4);
  const lum = (x, y) => { const i = (y * W + x) * 4; return shell[i + 3] ? shell[i] : -1; };
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const l = lum(x, y); if (l > 80) put(x, y, l > 235 ? hi : l > 195 ? mid : low); }
  for (const [sx, sy] of spots) for (const [dx, dy] of [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [1, 2], [1, -1]]) { const l = lum(sx + dx, sy + dy); if (l > 195 && l <= 235) put(sx + dx, sy + dy, spot); }
  const left = Math.round(32 - mark[0].length / 2), top = Math.round(35 - mark.length / 2);
  mark.forEach((r, y) => [...r].forEach((ch, x) => ch !== "." && put(left + x, top + y, colours[ch])));
  await sharp(o, raw).png().toFile(`${D}eggs/${e}.png`);
}

const toHsl = (r, g, b) => { r /= 255; g /= 255; b /= 255; const a = Math.max(r, g, b), c = Math.min(r, g, b), l = (a + c) / 2, d = a - c; if (!d) return [0, 0, l]; const s = d / (1 - Math.abs(2 * l - 1)); return [60 * (a === r ? ((g - b) / d + 6) % 6 : a === g ? (b - r) / d + 2 : (r - g) / d + 4), s, l]; };

// A colour ramp, dark to light: pick a point along it by how light the source pixel is.
const ramp = (...stops) => { const c = stops.map(hex); return (l, from, to) => {
  const t = Math.min(0.9999, Math.max(0, (l - from) / (to - from))) * (c.length - 1), k = Math.floor(t);
  return c[k].map((n, j) => Math.round(n + (c[k + 1][j] - n) * (t - k)));
}; };
const gold = ramp("#A8650A", "#E09A1A", "#FFCB3D", "#FFE98F", "#FFFBE0");
const ivory = ramp("#8F5F2A", "#CFA05A", "#F6E2B4", "#FFF6DC");
const jade = ramp("#07504F", "#0F8580", "#27BFA6", "#8CF0D4");
const ruby = ramp("#4A0720", "#8E1238", "#D3264F", "#F4728C");
const violet = ramp("#3B2A86", "#7D5FD0", "#B9A2F0", "#E6DAFF", "#F6F0FF");

// Each gets one jewel colour for its coat; belly, ears and element mark turn gold.
const rare = {
  earth: (h, s, l) => (h > 60 && h < 170 ? gold(l, 0.25, 0.62) : l > 0.72 ? gold(l, 0.45, 1) : ivory(l, 0.28, 0.6)),
  water: (h, s, l, y) => (y < 16 || h < 185 ? gold(l, 0.25, 1) : jade(l, 0.2, 0.82)),
  fire: (h, s, l, y) => (y < 15 || h > 24 || l > 0.75 ? gold(l, 0.25, 0.98) : ruby(l, 0.15, 0.74)),
  electricity: (h, s, l, y, x) => (h > 30 && h < 70 ? gold(l, 0.25, 0.8) : y < 30 && l > 0.6 && l < 0.9 && (x < 23 || x > 40) ? gold(l, 0.4, 0.95) : violet(l, 0.3, 1)),
  gravity: (h, s, l, y, x) => (y < 17 && x > 26 && x < 39 ? gold(l, 0, 1) : h > 310 ? [255, 150, 120] : l > 0.75 ? gold(l, 0.5, 0.95) : gold(l, 0.18, 0.72)),
};
const sparkles = [[56, 27, 3], [8, 13, 2], [7, 47, 2]];

for (const { name, element: e, evolved } of PETS) for (const v of evolved ? [""] : ["", "-hat"]) {
  const d = await read(`kids/${name}${v}.png`), o = Buffer.from(d);
  const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= W ? 0 : d[(y * W + x) * 4 + 3]);
  for (let i = 0; i < W * W; i++) {
    const p = i * 4, x = i % W, y = i >> 6;
    if (!d[p + 3]) continue;
    const [h, s, l] = toHsl(d[p], d[p + 1], d[p + 2]);
    if (l < 0.13) {
      // The outside line turns dark gold; lines inside the pet stay dark.
      if (!at(x - 1, y) || !at(x + 1, y) || !at(x, y - 1) || !at(x, y + 1)) o.set(hex("#6E4306"), p);
      continue;
    }
    // Leave the eyes, nose and mouth as they are.
    const eye = y >= 29 && y <= 35 && ((x >= 22 && x <= 28) || (x >= 35 && x <= 41));
    const mouth = y >= 34 && y <= 39 && x >= 29 && x <= 34 && (l < 0.8 && s > 0.3 && (h > 325 || h < 15 || l < 0.35) || l < 0.3);
    if (mouth || (eye && (s < 0.35 || l < 0.3))) continue;
    o.set(rare[e](h, s, l, y, x), p);
  }
  for (const [x, y, r] of sparkles) for (let k = -r; k <= r; k++) {
    const c = Math.abs(k) < r - 1 || !k ? "#FFD24A" : "#F0A818";
    o.set([...hex(c), 255], (y * W + x + k) * 4);
    o.set([...hex(c), 255], ((y + k) * W + x) * 4);
  }
  await sharp(o, raw).png().toFile(`${D}kids/${name}-rare${v}.png`);
}
