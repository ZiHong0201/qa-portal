// The eating animation for every pet and every food: four bites that finish it. Free.
//   eating/<element>[-rare][-hat].png     576x64, the pet: bite, chew (four times over), then all gone
//   eating/<element>[-rare]-<food>.png    the same nine frames of the food and the paws holding it,
//                                         a separate layer so clothes can go in between
//   eating-sheet.png                     every picture, for one pet
//   eating.gif, eating-rare.gif          all five pets, moving
import fs from "node:fs";
import sharp from "sharp";
import { PETS } from "./pets.mjs";
const D = "design/pixellab/", W = 64, raw = (width, height = width) => ({ raw: { width, height, channels: 4 } });
export const foods = ["cookie", "watermelon", "croissant", "satay", "ais-kacang", "nasi-lemak"];
const elements = ["earth", "water", "fire", "electricity", "gravity"];
const size = { cookie: 19, watermelon: 21, croissant: 23, satay: 23, "ais-kacang": 19, "nasi-lemak": 25 };
const crumb = { cookie: "#C98A3C", watermelon: "#F9474A", croissant: "#E8A23A", satay: "#8A3E1E", "ais-kacang": "#F2676B", "nasi-lemak": "#FFFFFF" };
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const INK = [38, 20, 14];
fs.mkdirSync(D + "eating", { recursive: true });

export const BITES = 4;
const SERVED = new Set(["ais-kacang", "nasi-lemak"]);

/**
 * The food at held size with `eaten` of its four bites gone, sitting on the
 * pet's lap line. What cannot be eaten stays: plate, bowl, sticks and rind.
 */
async function held(f, eaten, biting) {
  const { data, info: { width: w, height: h } } = await sharp(await sharp(`${D}food/${f}.png`).trim().png().toBuffer())
    .resize(size[f], size[f], { fit: "inside", kernel: "lanczos3" }).modulate({ brightness: f === "satay" ? 1.35 : 1.05, saturation: 1.1 }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const o = Buffer.alloc(W * W * 4), served = SERVED.has(f), part = eaten / BITES;
  const x0 = Math.round(32 - w / 2);
  let y0 = Math.min(43, 59 - h) + (f === "nasi-lemak" ? 1 : 0) - (biting && !served ? 2 : 0);
  const put = (x, y, c) => x >= 0 && y >= 0 && x < W && y < W && o.set([...c, 255], (y * W + x) * 4);

  // The food as a grid of colours, null where there is nothing.
  const g = Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => { const p = (y * w + x) * 4; return data[p + 3] > 110 ? [...data.subarray(p, p + 3)] : null; }));
  const each = (fn) => g.forEach((row, y) => row.forEach((c, x) => { g[y][x] = fn(x, y, c); }));
  const inside = (x, y, cx, cy, rx, ry) => ((x + 0.5 - cx * w) / (rx * w)) ** 2 + ((y + 0.5 - cy * h) / (ry * h)) ** 2 < 1;
  if (eaten && f === "nasi-lemak") {
    // Cleared from the right, leaving the plate.
    each((x, y, c) => (c && inside(x, y, 0.5, 0.46, 0.41, 0.36) && x > w * (0.8 - 0.74 * part) + (y % 3) - 1 ? (inside(x, y, 0.5, 0.5, 0.33, 0.24) ? [205, 224, 242] : [158, 188, 218]) : c));
    if (part === 1) for (const [x, y] of [[0.35, 0.5], [0.42, 0.62], [0.66, 0.45]]) g[Math.floor(y * h)][Math.floor(x * w)] = [190, 60, 30];
  } else if (eaten && f === "ais-kacang") {
    // The mound sinks into the bowl; the spoon stays standing in it.
    const line = h * (0.12 + 0.5 * part);
    each((x, y, c) => {
      if (!c || y >= line) return c;
      const spoon = x > w * 0.7 && y < h * 0.3 && Math.max(...c) - Math.min(...c) < 45;
      if (spoon) return c;
      if (inside(x, y, 0.5, 0.42, 0.43, 0.2)) return y < h * 0.36 ? [104, 134, 166] : [140, 170, 200];
      return y < h * 0.3 ? null : c;
    });
  } else if (eaten && f === "satay") {
    // Bare sticks behind, meat gone from the top end down.
    each((x, y, c) => (c && (x / w - y / h + 1) / 2 > 0.86 - 0.66 * part ? null : c));
    for (const [ax, ay, bx, by] of [[0.04, 0.8, 0.7, 0.02], [0.15, 0.88, 0.84, 0.1], [0.27, 0.95, 0.97, 0.18]]) for (let k = 0; k <= 60; k++) {
      const x = Math.floor((ax + ((bx - ax) * k) / 60) * w), y = Math.floor((ay + ((by - ay) * k) / 60) * h);
      if (g[y] && x < w && !g[y][x]) g[y][x] = [226, 170, 96];
    }
  } else if (eaten) {
    // Bite marks work down from the top; a watermelon's rind is left.
    const line = f === "watermelon" ? Math.min(h * (0.18 + 0.2 * eaten), h - 5) : h * part;
    // What is left comes up to meet the mouth.
    y0 -= Math.round(line * (biting ? 0.95 : 0.55));
    each((x, y, c) => (part === 1 && f !== "watermelon" ? null : y < line + 1.6 * Math.abs(Math.sin(((x - w / 2) * Math.PI) / 6)) - 0.8 ? null : c));
  }

  const on = (x, y) => !!g[y]?.[x];
  // Paws hold the food by its edges, half way down what is left of it.
  let grip = { left: 19, right: 40, top: 48 - (biting && !served ? 2 : 0) };
  if (!served && f !== "satay") {
    const xs = [], ys = [];
    each((x, y, c) => { if (c) { xs.push(x); ys.push(y); } return c; });
    if (xs.length) grip = { left: x0 + Math.min(...xs) - 3, right: x0 + Math.max(...xs) - 1, top: Math.round(y0 + (Math.min(...ys) + Math.max(...ys)) / 2) - 1 };
  }
  for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) {
    if (on(x, y)) put(x0 + x, y0 + y, g[y][x]);
    else if (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1)) put(x0 + x, y0 + y, INK);
  }
  const c = hex(crumb[f]);
  if (served && biting) {
    // A loaded spoon on its way in.
    for (let k = 0; k < 6; k++) { put(36 + k, 40 + k, [214, 224, 236]); put(37 + k, 40 + k, INK); put(36 + k, 41 + k, INK); }
    [".####.", "#cccc#", "#cccc#", ".####."].forEach((row, y) => [...row].forEach((ch, x) => ch !== "." && put(30 + x, 38 + y, ch === "#" ? INK : c)));
  }
  // Crumbs fall while it chews, and a few are left at the end.
  if (!biting) for (const [x, y] of [[[26, 41], [38, 42], [24, 43]], [[25, 42], [37, 41], [39, 43]]][eaten % 2]) put(x, y, c);
  return { layer: o, empty: !g.some((row) => row.some(Boolean)), grip };
}

/** The pet's own paws, over the edges of the food. */
function paws(pet, { left, right, top }) {
  const count = new Map();
  for (let y = 46; y <= 51; y++) for (let x = 17; x <= 22; x++) { const p = (y * W + x) * 4, c = [...pet.subarray(p, p + 3)]; if (pet[p + 3] && Math.max(...c) > 70 && c.join() !== "110,67,6") count.set(c.join(), (count.get(c.join()) ?? 0) + 1); }
  const fur = [...count].sort((a, b) => b[1] - a[1])[0][0].split(",").map(Number), o = Buffer.alloc(W * W * 4);
  const shape = [".###.", "#ooo#", "#ooo#", "#ooo#", ".###."];
  shape.forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== ".") for (const X of [left + x, right + x]) o.set([...(ch === "#" ? fur.map((n) => Math.round(n * 0.35)) : fur), 255], ((top + y) * W + X) * 4); }));
  return o;
}

// Bite then chew, four times, then a pleased face over what is left.
const steps = [...Array(BITES).keys()].flatMap((k) => [["bite", k, true], ["chew", k + 1, false]]).concat([["happy", BITES, false]]);
const layers = Object.fromEntries(await Promise.all(foods.map(async (f) => [f, await Promise.all(steps.map(([, eaten, biting]) => held(f, eaten, biting)))])));
const frames = {};
fs.rmSync(`${D}eating`, { recursive: true, force: true });
fs.mkdirSync(`${D}eating`);
const strip = (all, name) => sharp({ create: { width: W * all.length, height: W, channels: 4, background: "#0000" } }).composite(all.map((input, i) => ({ input, left: i * W, top: 0 }))).png().toFile(`${D}eating/${name}.png`);
for (const r of ["", "-rare"]) await Promise.all(PETS.map(async ({ name: e, evolved }) => {
  const pet = await sharp(`${D}kids/${e}${r}.png`).ensureAlpha().raw().toBuffer();
  const eat = (file) => Promise.all(steps.map(([face]) => sharp(file).composite([{ input: `${D}faces/${e}${r}-${face}.png` }]).png().toBuffer()));
  const body = await eat(`${D}kids/${e}${r}.png`);
  await strip(body, e + r);
  // Evolved, it wears a hat as it is, and its paws are the ones it had when young.
  if (evolved) return;
  await strip(await eat(`${D}kids/${e}${r}-hat.png`), e + r + "-hat");
  for (const f of foods) {
    const food = await Promise.all(steps.map((_, i) => sharp({ create: { width: W, height: W, channels: 4, background: "#0000" } }).composite([
      { input: layers[f][i].layer, ...raw(W) },
      ...(layers[f][i].empty ? [] : [{ input: paws(pet, layers[f][i].grip), ...raw(W) }]),
    ]).png().toBuffer()));
    frames[e + r + f] = await Promise.all(food.map((input, i) => sharp(body[i]).composite([{ input }]).png().toBuffer()));
    await strip(food, `${e}${r}-${f}`);
  }
}));

const big = (b, n) => sharp(b).resize(n, n, { kernel: "nearest" }).png().toBuffer();
const L = [];
for (const [y, f] of foods.entries()) for (const [x, b] of frames["electricity" + f].entries()) L.push({ input: await big(b, 192), left: x * 196, top: y * 180 });
await sharp({ create: { width: 196 * steps.length, height: 180 * foods.length + 12, channels: 3, background: "#fff" } }).composite(L).png().toFile(D + "eating-sheet.png");

await Promise.all(["", "-rare"].map(async (r) => {
  const pages = await Promise.all(steps.map(async (_, i) => {
    const P = [];
    for (const [y, e] of elements.entries()) for (const [x, f] of foods.entries()) P.push({ input: await big(frames[e + r + f][i], 128), left: x * 136 + 4, top: y * 132 + 2 });
    return sharp({ create: { width: 820, height: 662, channels: 3, background: "#fff" } }).composite(P).png().toBuffer();
  }));
  await sharp(pages, { join: { animated: true } }).gif({ delay: steps.map(([face]) => (face === "happy" ? 1500 : 450)), loop: 0 }).toFile(`${D}eating${r}.gif`);
}));
