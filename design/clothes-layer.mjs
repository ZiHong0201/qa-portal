// Cuts clothing out of a dressed fox cub and lays it on all five kids. Costs no generations.
// node design/clothes-layer.mjs <name>   reads clothes/<name>-on-<pet>.png
import sharp from "sharp";
import fs from "node:fs";
const name = process.argv[2], dir = "design/pixellab/";
const base = fs.readdirSync(`${dir}clothes`).find((f) => f.startsWith(`${name}-on-`)).slice(name.length + 4, -4);
// Which changed pixels really belong to the item; PixelLab sometimes nudges others.
const keep = {
  glasses: (x, y, r, g, b) => r > b, // frames only, so every pet keeps its own eye colour
  backpack: (x, y) => y >= 40, // body only
  gradcap: (x, y) => y >= 13, // not the otter's water drop above it
}[name] ?? (() => true);
const raw = { raw: { width: 64, height: 64, channels: 4 } };
const read = (f) => sharp(dir + f).ensureAlpha().raw().toBuffer();
const [bare, worn] = await Promise.all([read(`kids/${base}.png`), read(`clothes/${name}-on-${base}.png`)]);
const layer = Buffer.alloc(64 * 64 * 4);
for (let i = 0; i < layer.length; i += 4) {
  if (!worn[i + 3]) continue;
  const change = bare[i + 3] ? Math.max(...[0, 1, 2].map((c) => Math.abs(bare[i + c] - worn[i + c]))) : 255;
  if (change > 40 && keep((i / 4) % 64, i >> 8, worn[i], worn[i + 1], worn[i + 2])) worn.copy(layer, i, i, i + 4);
}
if (name === "gradcap") layer.copyWithin(2 * 64 * 4, 0).fill(0, 0, 2 * 64 * 4); // sits 2px lower than it was drawn
// Dark frames vanish on the indigo bunny, so it gets gold ones.
const gold = Buffer.from(layer);
for (let i = 0; i < gold.length; i += 4) if (gold[i + 3]) gold.set([250, 199, 117], i);
const layerFor = (e) => (name === "glasses" && e === "gravity" ? gold : layer);
const kid = (e) => `${dir}kids/${e}${["gradcap", "santahat"].includes(name) ? "-hat" : ""}.png`; // run hat-kids.mjs first
if (name === "glasses") await sharp(gold, raw).png().toFile(`${dir}clothes/glasses-gravity.png`);
await sharp(layer, raw).png().toFile(`${dir}clothes/${name}.png`);
fs.mkdirSync(`${dir}clothes/preview`, { recursive: true });
await Promise.all(["earth", "water", "fire", "electricity", "gravity"].map((e) =>
  sharp(kid(e)).composite([{ input: layerFor(e), ...raw }]).png().toFile(`${dir}clothes/preview/${name}-${e}.png`)));
