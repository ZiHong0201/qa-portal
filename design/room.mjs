// The Pet House: cuts furniture/sheet.png into pieces and draws the empty room, rug, picture,
// fairy lights, ball and heart. Free. Also writes house-preview.png, every piece in its place.
// The places here must match PLACES in src/lib/pet-house.ts.
import sharp from "sharp";
const D = "design/pixellab/furniture/", rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const canvas = (w, h) => { const d = Buffer.alloc(w * h * 4); return { w, h, d,
  put(x, y, c, a = 255) { if (x >= 0 && y >= 0 && x < w && y < h) d.set([...(typeof c === "string" ? rgb(c) : c), a], (y * w + x) * 4); },
  box(x, y, bw, bh, c) { for (let j = y; j < y + bh; j++) for (let i = x; i < x + bw; i++) this.put(i, j, c); },
  save(name) { return sharp(d, { raw: { width: w, height: h, channels: 4 } }).png().toFile(`${D}${name}.png`); } }; };
const INK = "#1a1420";

// --- Furniture off the sheet, its grey ground shadow turned into a soft see-through one.
const W = 192, H = 128, s = await sharp(D + "sheet.png").ensureAlpha().raw().toBuffer();
const grey = (p) => { const [r, g, b] = s.subarray(p, p + 3); return Math.max(r, g, b) - Math.min(r, g, b) < 16 && r > 60; };
const seen = new Uint8Array(W * H), todo = [];
for (let i = 0; i < W * H; i++) if (!s[i * 4 + 3]) { seen[i] = 1; todo.push(i); }
while (todo.length) {
  const i = todo.pop(), x = i % W;
  for (const n of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (n >= 0 && n < W * H && !seen[n] && grey(n * 4)) { seen[n] = 1; s.set([50, 25, 20, 70], n * 4); todo.push(n); }
}
const sheet = await sharp(s, { raw: { width: W, height: H, channels: 4 } }).png().toBuffer();
const cuts = { bookshelf: [14, 5, 40, 62], desk: [68, 9, 60, 60], lamp: [148, 5, 26, 58], bed: [8, 70, 58, 54], beanbag: [80, 76, 44, 44], plant: [138, 71, 40, 49] };
await Promise.all(Object.entries(cuts).map(([n, [left, top, width, height]]) => sharp(sheet).extract({ left, top, width, height }).png().toBuffer().then((b) => sharp(b).trim().flop(n === "desk").png().toFile(`${D}${n}.png`))));

// --- The room: striped wall, window, skirting, plank floor.
const r = canvas(192, 128), FLOOR = 74;
for (let y = 0; y < FLOOR; y++) for (let x = 0; x < 192; x++) r.put(x, y, x % 16 < 8 ? "#cfe6f5" : "#c2ddf0");
for (let y = 6; y < FLOOR; y += 16) for (let x = 4; x < 192; x += 16) { const o = (y - 6) % 32 ? 8 : 0; for (const [a, b] of [[1, 0], [0, 1], [2, 1], [1, 2]]) r.put(x + o + a - 1, y + b, "#e6f3fb"); }
r.box(0, FLOOR - 6, 192, 1, "#8fb4cf"); r.box(0, FLOOR - 5, 192, 4, "#f7fbff"); r.box(0, FLOOR - 1, 192, 1, "#7d5a3c");
const plank = ["#d9a066", "#d1965b", "#dca86f"], rows = [6, 7, 9, 10, 11, 12];
for (let y = FLOOR, k = 0; y < 128; y += rows[k++]) {
  const h = rows[k] ?? 12, len = 44;
  for (let j = y; j < Math.min(128, y + h); j++) for (let x = 0; x < 192; x++) {
    const n = x + k * 19, seam = n % len === 0 || j === y;
    r.put(x, j, seam ? "#a86f3f" : plank[(Math.floor(n / len) + k) % 3]);
  }
  for (let x = 6 + k * 7; x < 192; x += 31) for (let i = 0; i < 6; i++) r.put(x + i, y + Math.floor(h / 2), "#c48748");
}
r.box(0, FLOOR, 192, 1, "#8a5a32");
r.box(78, 10, 36, 34, INK); r.box(79, 11, 34, 32, "#ffffff"); r.box(82, 14, 28, 26, "#8fd3ff");
for (let y = 14; y < 24; y++) r.box(82, y, 28, 1, y < 18 ? "#6cc0f7" : "#7dcafb");
for (const [x, y, w] of [[85, 19, 8], [86, 18, 5], [99, 24, 9], [101, 23, 5]]) r.box(x, y, w, 1 + (w > 6), "#ffffff");
for (let x = 82; x < 110; x++) { const h = Math.round(4 + 2.5 * Math.sin(x / 4)); r.box(x, 40 - h, 1, h, "#6cc04a"); r.put(x, 40 - h, "#8ede62"); }
r.box(95, 14, 2, 26, "#ffffff"); r.box(82, 26, 28, 2, "#ffffff"); r.box(76, 43, 40, 3, INK); r.box(77, 44, 38, 1, "#ffffff");
r.box(72, 7, 48, 2, "#8a5a32"); for (const x of [71, 120]) r.box(x, 6, 2, 4, "#5d3a1e");
for (const m of [0, 1]) for (let y = 9; y < 40; y++) { const w = y < 30 ? 9 - Math.floor((y - 9) / 6) : 6 + Math.floor((y - 30) / 5); for (let i = 0; i <= w; i++) { const x = m ? 117 - i : 74 + i; r.put(x, y, i === w || i === 0 || y === 39 ? "#b8434f" : i % 3 ? "#f07f7f" : "#dd6468"); } }
await r.save("room");

// --- Rug, picture, fairy lights, ball, heart.
const rug = canvas(84, 24);
for (let y = 0; y < 24; y++) for (let x = 0; x < 84; x++) {
  const q = Math.hypot((x + 0.5 - 42) / 42, (y + 0.5 - 12) / 12);
  if (q < 1) rug.put(x, y, q > 0.95 ? "#5a2f86" : q > 0.84 ? "#ffd76b" : q > 0.72 ? "#8b5cd6" : q > 0.45 ? "#a57be8" : q > 0.36 ? "#ffd76b" : "#8b5cd6");
}
await rug.save("rug");
const pic = canvas(24, 20);
pic.box(0, 0, 24, 20, INK); pic.box(1, 1, 22, 18, "#e0a44e"); pic.box(3, 3, 18, 14, "#1d2b5e");
["...##...", "...##...", "########", ".######.", "..####..", ".##..##."].forEach((l, y) => [...l].forEach((c, x) => c === "#" && pic.put(8 + x, 6 + y, "#ffe27a")));
for (const [x, y] of [[5, 5], [18, 6], [6, 14], [17, 14], [12, 4]]) pic.put(x, y, "#ffffff");
await pic.save("picture");
const li = canvas(192, 16);
for (let x = 0; x < 192; x++) { const y = Math.round(2 + 5 * Math.sin(((x % 48) / 48) * Math.PI)); li.put(x, y, "#3b5a3f"); if (x % 12 === 6) { const c = ["#ffd84d", "#ff7b7b", "#6fe08a", "#6cc0f7"][Math.floor(x / 12) % 4]; li.box(x - 2, y + 1, 5, 5, INK); li.box(x - 1, y + 1, 3, 4, c); li.put(x - 1, y + 1, "#ffffff"); } }
await li.save("lights");
const ball = canvas(16, 16);
for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const q = Math.hypot(x - 7.5, y - 7.5), a = Math.atan2(y - 9, x - 6); if (q < 8) ball.put(x, y, q > 6.9 ? INK : Math.hypot(x - 5, y - 5) < 1.6 ? "#ffffff" : ["#ff5a5a", "#ffd84d", "#4db4f5"][Math.floor(((a + Math.PI) / (2 * Math.PI)) * 6) % 3]); }
await ball.save("ball");
const heart = canvas(11, 10);
[".##...##.", "####.####", "#########", "#########", ".#######.", "..#####..", "...###...", "....#...."].forEach((l, y) => [...l].forEach((c, x) => { if (c === "#") for (const [i, j] of [[0, 0], [1, 0], [2, 0], [0, 1], [2, 1], [1, 2]]) if (!heart.d[((y + j) * 11 + x + i) * 4 + 3]) heart.put(x + i, y + j, INK); }));
[".##...##.", "####.####", "#########", "#########", ".#######.", "..#####..", "...###...", "....#...."].forEach((l, y) => [...l].forEach((c, x) => c === "#" && heart.put(x + 1, y + 1, x < 3 && y < 2 && x > 0 ? "#ffc2cf" : "#ff5d84")));
await heart.save("heart");

const PLACES = { lights: [0, 0], picture: [128, 12], bookshelf: [5, 26], lamp: [44, 30], desk: [134, 34], rug: [54, 101], bed: [2, 75], plant: [156, 81], beanbag: [121, 86] };
const layers = Object.entries(PLACES).map(([n, [left, top]]) => ({ input: `${D}${n}.png`, left, top }));
layers.push({ input: "design/pixellab/kids/electricity.png", left: 60, top: 58 });
const all = await sharp(D + "room.png").composite(layers).png().toBuffer();
await sharp(all).resize(1152, 768, { kernel: "nearest" }).toFile("design/pixellab/house-preview.png");
for (const n of Object.keys(PLACES)) { const m = await sharp(`${D}${n}.png`).metadata(); console.log(n, m.width, m.height); }
