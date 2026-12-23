// Each piece of clothing on its own, for the shop. What a pet wears is only
// the parts that show around its body, so the lab coat, cape, backpack,
// jumper and scarf are drawn whole here; the rest are cut from what is worn.
// node design/clothes-alone.mjs   writes design/pixellab/clothes/alone/<name>.png
import fs from "node:fs";
import sharp from "sharp";
const DIR = "design/pixellab/clothes/";
fs.mkdirSync(`${DIR}alone`, { recursive: true });

// In a half, the last column is the middle, and the rest is mirrored.
const DRAWN = {
  labcoat: {
    colours: { K: "#46557a", W: "#ffffff", S: "#c9d3e6", L: "#8fc7ee", D: "#7d8db0" },
    extra: [[15, 8, "#0b63e5"], [15, 9, "#0b63e5"], [15, 10, "#46557a"]], // a pen in the pocket
    half: `
.......KKKKK
.....KKWWKLL
...KKWWWSKLL
..KWWWWWSSKL
.KWWWWWWWSSK
.KWWWWWWWWSK
KWWWSWWWWWWK
KWWWSWWWWWDK
KWWSKWWWWWWK
KWWSKWWWWWWK
KWWSKWSSSSWK
KWWSKWSWWSDK
KSSSKWSWWSWK
KKKKKWSSSSWK
....KWWWWWWK
....KWWWWWDK
....KWWWWWWK
....KWWWWWWK
....KSSSSSSK
....KKKKKKKK`,
  },
  cape: {
    colours: { K: "#0a1228", N: "#1f2f66", M: "#34489a", D: "#141f47", Y: "#f6b93b", C: "#22b3f0" },
    half: `
......KKKKKK
....KKYYYYYY
...KNNNNNYCC
..KNNMNNNYCC
..KNMNNNNNYY
.KNNMNNNNNNN
.KNMNNNNNNDN
.KNMNNDNNNDN
.KNMNNDNNNDN
KNNMNNDNNNDN
KNMNNNDNNNDN
KNMNNNDNNNDN
KNMNNNDNNNDN
KNMNNNDNNNDN
KNMNNNDNNNDN
KNMNNNDNNNDN
KNMNNNDNNNDN
KYYYYYYYYYYY
KKKKKKKKKKKK`,
  },
  backpack: {
    colours: { K: "#06391f", G: "#2fae3a", L: "#7ddb6b", D: "#1b7d33", Y: "#f9c81c" },
    half: `
.........KKK
........KK..
......KKKKKK
....KKGGGGGG
...KGGLLGGGG
...KGLGGGGGG
...KGGGGGGGG
...KGGGGGGGG
...KDDDDDDDD
...KKKKKKKYY
...KGGGGGGYY
.KKKGGGGGGKK
KGGKGKKKKKKK
KGDKGKLLGGGG
KGDKGKGGGGGG
KGDKGKGGGGGG
KGDKGKGGGGGG
KKKKGKDDDDDD
...KDKKKKKKK
...KDDDDDDDD
....KKKKKKKK`,
  },
  xmasshirt: {
    colours: { K: "#4d0712", R: "#e3242b", D: "#a80f1d", G: "#2f9e44", Y: "#ffd43b", B: "#7a4a21", W: "#ffffff" },
    half: `
........KKKK
......KKRRRR
....KKRKDDDD
..KKRRRRRRRR
.KRRRRRRRRRY
.KRRRDRRRRRG
KRRRRDRRRRGG
KRRRDKRRRRGG
KRRRKKRRRGGY
KRRDKKRRRRGG
KRRDKKRRRGGG
KWWWKKRRGYGG
KWWWKKRRRRRB
KKKKKKRRRRRB
....KKRRRRRR
....KWWWWWWW
....KWWWWWWW
....KKKKKKKK`,
  },
  scarf: {
    colours: { K: "#4d0712", R: "#e3242b", D: "#a80f1d" },
    whole: `
....KKKKKKKKKKK....
..KKRRRRRRRRRRRKK..
.KRRDDDDDDDDDDDRRK.
KRRDKKKKKKKKKKKDRRK
KRRRKKKKKKKKKKKRRRK
KRDRRRKKKKKKKRRRDRK
KRDDRRRRRRRRRRRDDRK
.KRDDRRDDRRRRRDDRK.
..KRRDRRDDRRRDRRK..
...KKKDRRRRRDKKK...
.....KRRRKRRRK.....
.....KRRRKRRRRK....
.....KDDDKRDDDK....
.....KRRRK.KRRRK...
.....KRRRK.KRRRK...
.....KDDDK.KDDDK...
.....KRRRK.KRRRK...
.....KRRRK.KKKKK...
.....KKKKK.........`,
  },
};

// Cut from what is worn; an outline where white would vanish on a pale card.
const CUT = { gradcap: null, santahat: "#5a0a16", glasses: null };

const rgba = (hex) => [...Buffer.from(hex.slice(1), "hex"), 255];
const SIZE = 32; // every picture is this square, so all are the same scale

async function write(name, w, h, px) {
  const left = Math.floor((SIZE - w) / 2), top = Math.floor((SIZE - h) / 2);
  await sharp({ create: { width: SIZE, height: SIZE, channels: 4, background: "#0000" } })
    .composite([{ input: px, raw: { width: w, height: h, channels: 4 }, left, top }])
    .png().toFile(`${DIR}alone/${name}.png`);
}

for (const [name, { colours, half, whole, extra = [] }] of Object.entries(DRAWN)) {
  const rows = whole?.trim().split("\n") ?? half.trim().split("\n").map((r) => r + [...r.slice(0, -1)].reverse().join(""));
  const w = rows[0].length, h = rows.length, px = Buffer.alloc(w * h * 4);
  rows.forEach((r, y) => {
    if (r.length !== w) throw new Error(`${name} row ${y} is ${r.length} wide, not ${w}`);
    [...r].forEach((c, x) => c !== "." && px.set(rgba(colours[c]), (y * w + x) * 4));
  });
  for (const [x, y, c] of extra) px.set(rgba(c), (y * w + x) * 4);
  await write(name, w, h, px);
}

for (const [name, line] of Object.entries(CUT)) {
  // The layer is 64 square; find the drawn part, with a pixel spare all round.
  const layer = await sharp(`${DIR}${name}.png`).ensureAlpha().raw().toBuffer();
  const xs = [], ys = [];
  for (let i = 0; i < 64 * 64; i++) if (layer[i * 4 + 3]) { xs.push(i % 64); ys.push(i >> 6); }
  const left = Math.min(...xs) - 1, top = Math.min(...ys) - 1;
  const w = Math.max(...xs) - left + 2, h = Math.max(...ys) - top + 2;
  const data = await sharp(layer, { raw: { width: 64, height: 64, channels: 4 } }).extract({ left, top, width: w, height: h }).raw().toBuffer();
  const out = Buffer.from(data);
  const at = (x, y) => x >= 0 && y >= 0 && x < w && y < h && data[(y * w + x) * 4 + 3] > 0;
  if (line) {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!at(x, y) && (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1))) out.set(rgba(line), (y * w + x) * 4);
    }
  }
  if (name === "glasses") {
    // A lighter frame and pale lenses, to show on a dark page too. A lens is
    // any gap that the empty space outside cannot reach.
    const outside = new Set([0]), next = [0];
    while (next.length) {
      const i = next.pop(), x = i % w, y = (i - x) / w;
      for (const [a, b] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
        const j = b * w + a;
        if (a >= 0 && b >= 0 && a < w && b < h && !at(a, b) && !outside.has(j)) { outside.add(j); next.push(j); }
      }
    }
    for (let i = 0; i < w * h; i++) if (!outside.has(i)) out.set(rgba(data[i * 4 + 3] ? "#a8623a" : "#cfe8fa"), i * 4);
  }
  await write(name, w, h, out);
}
