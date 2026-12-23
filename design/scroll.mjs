// The "?" button and the rules scroll, drawn by hand -> design/pixellab/scroll/.
// The scroll comes in two pieces, so it can open to any height: a roll for the
// top and bottom, and a strip of paper repeated between them. Costs no generations.
import fs from "node:fs";
import sharp from "sharp";
const dir = "design/pixellab/scroll/";
fs.mkdirSync(dir, { recursive: true });
const C = { k: "#3b2412", w: "#8a5230", l: "#b9763f", g: "#f2b63c", y: "#ffe08a", o: "#c47a1c", p: "#fbeecb", q: "#f0dcab", s: "#dcbf84", b: "#fff8e4", B: "#1f1430", v: "#0b83d9", u: "#64b9f5", n: "#0a5aa0", W: "#ffffff" };

async function save(name, w, h, at) {
  const d = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = at(x, y);
    if (c) d.set([...Buffer.from(C[c].slice(1), "hex"), 255], (y * w + x) * 4);
  }
  await sharp(d, { raw: { width: w, height: h, channels: 4 } }).png().toFile(`${dir}${name}.png`);
}

const Q = [
  "......BBBBBB......",
  "....BBuuuuuuBB....",
  "...BuuvvvvvvvvB...",
  "..BuvvvWWWWvvvvB..",
  ".BuvvvWWWWWWvvvvB.",
  ".BuvvWWWvvWWWvvnB.",
  "BuvvvWWvvvvWWvvvnB",
  "BuvvvvvvvvvWWvvvnB",
  "BuvvvvvvvvWWWvvvnB",
  "BuvvvvvvvWWWvvvvnB",
  "BvvvvvvvWWWvvvvvnB",
  "BvvvvvvvWWvvvvvvnB",
  ".BvvvvvvvvvvvvvnB.",
  ".BvvvvvvWWvvvvvnB.",
  "..BvvvvvWWvvvvnB..",
  "...BnvvvvvvvvnB...",
  "....BBnnnnnnBB....",
  "......BBBBBB......",
];
await save("question", 18, 18, (x, y) => (Q[y][x] === "." ? null : Q[y][x]));

// The roll: 100 wide, 14 high, with a wooden knob at each end.
const W = 100, H = 14;
await save("roll", W, H, (x, y) => {
  const e = Math.min(x, W - 1 - x); // in from the nearer end
  if (e < 7) {
    const knob = [[4, 9], [3, 10], [3, 10], [4, 9], [2, 11], [2, 11], [2, 11]][e];
    if (y < knob[0] || y > knob[1]) return null;
    if (y === knob[0] || y === knob[1] || e === 0) return "k";
    if (e >= 4) return y < 5 ? "y" : y > 8 ? "o" : "g";
    return y < 6 ? "l" : "w";
  }
  if (y === 0 || y === H - 1 || e === 7) return e === 7 && (y === 0 || y === H - 1) ? null : "k";
  if (y < 3) return "b";
  if (y < 7) return "p";
  if (y < 10) return "q";
  return "s";
});

// The paper between the rolls: 16 rows that repeat, worn a little at the edges.
const worn = [0, 0, 0, 1, 1, 0, 0, 0, 0, 1, 2, 1, 0, 0, 0, 0];
await save("paper", W, 16, (x, y) => {
  const right = x >= W / 2, e = Math.min(x, W - 1 - x) - 10 - worn[right ? (y + 7) % 16 : y];
  if (e < 0) return null;
  if (e === 0) return "k";
  if (e < 3) return "s";
  if (e < 5) return "q";
  return (x * 7 + y * 13) % 97 === 0 ? "q" : "p";
});
