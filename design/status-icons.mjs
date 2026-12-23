// Draws the pet's status bars by hand: an icon each for hunger, health and mood,
// and the blocks the bars are made of -> design/pixellab/status/. Costs no generations.
import sharp from "sharp";
import fs from "node:fs";
const dir = "design/pixellab/status/";
fs.mkdirSync(dir, { recursive: true });

const INK = "#1f1430";
const draw = async (name, rows, colours) => {
  const w = rows[0].length, d = Buffer.alloc(w * rows.length * 4);
  rows.forEach((row, y) => {
    if (row.length !== w) throw new Error(`${name} row ${y} is ${row.length} wide, not ${w}`);
    [...row].forEach((ch, x) => {
      if (ch === ".") return;
      const hex = ch === "k" ? INK : colours[ch];
      d.set([1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).concat(255), (y * w + x) * 4);
    });
  });
  await sharp(d, { raw: { width: w, height: rows.length, channels: 4 } }).png().toFile(`${dir}${name}.png`);
};

await draw("hunger", [
  "....kkkkk.......",
  "..kkmmmmmkk.....",
  ".kmllmmmmmmk....",
  ".kmlmmmmmmmk....",
  "kmllmmmmmmmmk...",
  "kmlmmmmmmmmdk...",
  "kmmmmmmmmmmdk...",
  "kmmmmmmmmmddk...",
  ".kmmmmmmmddk....",
  ".kddmmmddddk....",
  "..kkdddddkwwk...",
  "....kkkkkkwwwk..",
  "..........kwwwkk",
  "...........kwwwk",
  "...........kwksk",
  "............k.k.",
], { m: "#c8743a", l: "#eda765", d: "#93492a", w: "#fff6e6", s: "#dccdb8" });

await draw("health", [
  "................",
  "..kkkk....kkkk..",
  ".krrrrk..krrrrk.",
  "krllrrrkkrrrrrrk",
  "krlrrrrrrrrrrrrk",
  "krlrrrrwwrrrrrdk",
  "krrrrrrwwrrrrrdk",
  "krrrrwwwwwwrrrdk",
  "krrrrwwwwwwrrrdk",
  ".krrrrrwwrrrrdk.",
  "..krrrrwwrrrdk..",
  "...krrrrrrrdk...",
  "....krrrrrdk....",
  ".....krrrdk.....",
  "......krdk......",
  ".......kk.......",
], { r: "#f0435e", l: "#ff9aa8", d: "#b8223f", w: "#ffffff" });

await draw("mood", [
  "................",
  "....kkkkkkkk....",
  "..kkyyyyyyyykk..",
  ".kyllyyyyyyyyyk.",
  ".kylyyyyyyyyyyk.",
  "kyyyyyyyyyyyyyyk",
  "kyyykyyyyyykyyok",
  "kyykykyyyykykyok",
  "kyppyyyyyyyyppok",
  "kyyykyyyyyykyyok",
  "kyyykkkkkkkkyyok",
  ".kyyykttttkyyok.",
  ".kyyyykkkkyyook.",
  "..kkyyyyyyookk..",
  "....kkkkkkkk....",
  "................",
], { y: "#ffd34d", l: "#fff0a8", o: "#e8a32c", p: "#ff9d8a", t: "#ff6f7d" });

const block = [".kkkkkkkk.", "kllllllllk", "klffffffsk", "kffffffffk", "kffffffffk", "kffffffssk", "kssssssssk", ".kkkkkkkk."];
await Promise.all([
  draw("block-hunger", block, { l: "#ffc78a", f: "#f58b34", s: "#c96318" }),
  draw("block-health", block, { l: "#ff9aa8", f: "#f0435e", s: "#b8223f" }),
  draw("block-mood", block, { l: "#fff0a8", f: "#ffcb3d", s: "#dc9a1f" }),
  draw("block-empty", block, { l: "#c9d5e3", f: "#dfe7f0", s: "#eef3f8" }),
]);
