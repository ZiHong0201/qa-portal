// Paints happy, sad, tired, biting and chewing faces for every kid, normal and rare. Each is a
// see-through layer that goes over the pet and under its clothes. Free.
import sharp from "sharp";
import { PETS } from "./pets.mjs";
const D = "design/pixellab/", W = 64, raw = { raw: { width: W, height: W, channels: 4 } };
for (const { name: e } of PETS) for (const v of ["", "-rare"]) {
  const d = await sharp(`${D}kids/${e}${v}.png`).ensureAlpha().raw().toBuffer();
  const px = (x, y) => [...d.subarray((y * W + x) * 4, (y * W + x) * 4 + 3)];
  const dark = px(24, 29), lip = px(29, 37), mix = (a, b, t) => a.map((n, i) => Math.round(n + (b[i] - n) * t));
  for (const mood of ["happy", "sad", "tired", "bite", "chew"]) {
    const o = Buffer.alloc(W * W * 4);
    const put = (x, y, c) => o.set([...c, 255], (y * W + x) * 4);
    const skinL = (y) => px(20, y), skinR = (y) => px(43, y);
    // Mirrored about x = 31.5, like the faces themselves.
    const both = (x, y, c) => { put(x, y, typeof c === "function" ? c(0) : c); put(63 - x, y, typeof c === "function" ? c(1) : c); };
    const skin = (y) => (r) => (r ? skinR(y) : skinL(y));
    const closeEyes = () => { for (let y = 29; y <= 35; y++) for (let x = 22; x <= 28; x++) both(x, y, skin(y)); };
    const arc = (rows, top) => rows.forEach((r, y) => [...r].forEach((ch, x) => ch === "#" && both(22 + x, top + y, dark)));
    const noMouth = () => { for (let y = 37; y <= 39; y++) for (let x = 29; x <= 34; x++) put(x, y, px(28, 38)); };
    if (mood === "happy") {
      closeEyes();
      arc(["..###..", ".##.##.", "##...##", "#.....#"], 30);
      for (const x of [21, 22, 23]) both(x, 35, [245, 138, 150]);
    }
    if (mood === "sad") {
      // Drooping outer lids, worried brows, a small frown and one tear.
      for (const [x, y] of [[24, 29], [25, 29], [23, 30], [22, 31]]) both(x, y, skin(y));
      for (const [x, y] of [[26, 29], [27, 29], [25, 30], [24, 30], [23, 31], [22, 32]]) both(x, y, dark);
      both(27, 27, px(27, 28)); both(28, 27, px(28, 28));
      const brow = mix(px(26, 26), dark, 0.6);
      for (const [x, y] of [[24, 27], [25, 27], [26, 26], [27, 26], [28, 25]]) both(x, y, brow);
      noMouth();
      for (const [x, y] of [[30, 38], [31, 38], [32, 38], [29, 39], [33, 39]]) put(x, y, lip);
      for (const [x, y] of [[23, 36], [22, 37], [23, 37], [24, 37], [22, 38], [24, 38], [23, 39]]) put(x, y, [47, 159, 235]);
      put(23, 38, [213, 243, 255]);
    }
    if (mood === "bite") {
      // Mouth wide open, eyes on the food.
      noMouth();
      for (let y = 36; y <= 41; y++) for (let x = 29; x <= 34; x++) {
        const edge = y === 36 || y === 41 || x === 29 || x === 34, corner = (y === 36 || y === 41) && (x === 29 || x === 34);
        if (!corner) put(x, y, edge ? [70, 22, 34] : y >= 39 ? [247, 112, 124] : [122, 34, 52]);
      }
    }
    if (mood === "chew") {
      // Eyes shut with pleasure, full cheeks, and a small chewing mouth.
      closeEyes();
      arc(["..###..", ".##.##.", "##...##", "#.....#"], 30);
      for (const [x, y] of [[21, 35], [22, 35], [23, 35], [24, 35], [21, 36], [22, 36], [23, 36], [24, 36], [22, 37], [23, 37]]) both(x, y, [245, 138, 150]);
      both(22, 35, [255, 196, 200]);
      noMouth();
      for (const [x, y] of [[29, 37], [30, 38], [31, 37], [32, 38], [33, 37]]) put(x, y, lip);
    }
    if (mood === "tired") {
      closeEyes();
      arc(["#.....#", "##...##", ".#####."], 32);
      noMouth();
      for (const x of [30, 31, 32]) put(x, 38, lip);
      const z = (x0, y0, n) => { for (let i = 0; i < n; i++) for (const [x, y] of [[i, 0], [i, n - 1], [n - 1 - i, i]]) put(x0 + x, y0 + y, [120, 146, 196]); };
      z(57, 8, 6); z(53, 17, 4);
    }
    await sharp(o, raw).png().toFile(`${D}faces/${e}${v}-${mood}.png`);
    if (process.argv[2]) await sharp(`${D}kids/${e}${v}.png`).composite([{ input: o, ...raw }]).png().toFile(`${process.argv[2]}/f-${e}${v}-${mood}.png`);
  }
}
