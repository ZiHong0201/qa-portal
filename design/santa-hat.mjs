// Draws the Santa hat by hand -> clothes/santahat.png, and previews it on all five kids. Costs no generations.
// PixelLab's own try (clothes/santahat-on-water.png) left a gap between the band and the red.
import sharp from "sharp";
const W = 64, dir = "design/pixellab/", raw = { raw: { width: W, height: W, channels: 4 } };
const C = { red: [226, 38, 38], light: [244, 82, 72], dark: [158, 18, 32], line: [58, 10, 22], white: [255, 255, 255], shade: [203, 216, 238] };
const px = new Map(), put = (x, y, c) => px.set(y * W + x, c);
const row = (y, a, b, c) => { for (let x = a; x <= b; x++) put(x, y, c); };
// The red, flopping over to the right: [y, from, to].
const red = [[13, 28, 34], [14, 26, 37], [15, 25, 39], [16, 24, 41], [17, 23, 42], [18, 22, 43], [19, 22, 43], [20, 21, 43], [21, 21, 42], [22, 21, 42]];
for (const [y, a, b] of red) row(y, a, b, C.red);
for (const [x, y] of [[28, 14], [29, 14], [30, 14], [27, 15], [28, 15], [26, 16], [27, 16], [25, 17], [26, 17], [25, 18]]) put(x, y, C.light);
// The fold, and the shadow over the band.
for (const [x, y] of [[36, 16], [37, 17], [38, 18], [38, 19], [39, 20], [39, 21], [40, 21]]) put(x, y, C.dark);
row(22, 21, 42, C.dark);
// The fur band, a little lumpy, with a soft shadow under it instead of an outline.
row(23, 20, 43, C.white); row(24, 19, 44, C.white); row(25, 19, 44, C.white); row(26, 20, 43, C.shade);
for (const x of [23, 24, 29, 30, 35, 36, 41]) put(x, 25, C.shade);
for (const x of [26, 27, 32, 33, 38, 39]) put(x, 26, C.white);
// The pom-pom.
row(18, 44, 46, C.white); for (const y of [19, 20]) row(y, 43, 47, C.white); row(21, 43, 47, C.shade); row(22, 44, 46, C.shade);
put(47, 20, C.shade); put(44, 21, C.white); put(45, 21, C.white);
// A dark line round the outside, above the band.
for (const i of [...px.keys()]) for (const n of [-1, 1, -W, W]) if (!px.has(i + n) && (i + n) / W < 23) px.set(i + n, C.line);
const d = Buffer.alloc(W * W * 4);
for (const [i, c] of px) d.set([...c, 255], i * 4);
await sharp(d, raw).png().toFile(`${dir}clothes/santahat.png`);
await Promise.all(["earth", "water", "fire", "electricity", "gravity"].map((e) => sharp(`${dir}kids/${e}-hat.png`).composite([{ input: d, ...raw }]).png().toFile(`${dir}clothes/preview/santahat-${e}.png`)));
