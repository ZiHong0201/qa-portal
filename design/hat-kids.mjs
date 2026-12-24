// Writes kids/<element>-hat.png: the same pet with its head mark raised so it shows above a hat.
import sharp from "sharp";
import { PETS } from "./pets.mjs";
const dir = "design/pixellab/kids/", W = 64, raw = { raw: { width: W, height: W, channels: 4 } };
const lift = { earth: 2, water: 4, fire: 4, electricity: 3, gravity: 5 };
// Evolved pets have too much on their heads to raise: the hat just goes on.
await Promise.all(PETS.filter((p) => !p.evolved).map(async ({ name, element: e }) => {
  const up = lift[e];
  const d = await sharp(`${dir}${name}.png`).ensureAlpha().raw().toBuffer();
  const mark = new Set();
  if (e === "earth") {
    // Leaves and stem down to where the stem meets the head.
    for (let y = 0; y < 17; y++) for (let x = 26; x < 38; x++) if (d[(y * W + x) * 4 + 3]) mark.add(y * W + x);
  } else if (e === "electricity") {
    for (let i = 0; i < 24 * W; i++) if (d[i * 4 + 3] && d[i * 4] > 200 && d[i * 4 + 2] < 140) mark.add(i);
  } else {
    // A floating mark: everything not joined to the body.
    // The bunny's moon outline touches its ears, so look at it before the outline was added.
    const plain = name === "gravity" ? await sharp(`${dir}gravity-original.png`).ensureAlpha().raw().toBuffer() : d;
    const body = new Set(), todo = [45 * W + 32];
    while (todo.length) {
      const i = todo.pop();
      if (body.has(i) || i < 0 || i >= W * W || !plain[i * 4 + 3]) continue;
      body.add(i);
      for (const n of [-1, 1, -W, W, -W - 1, -W + 1, W - 1, W + 1]) todo.push(i + n);
    }
    for (let i = 0; i < 24 * W; i++) if (d[i * 4 + 3] && !body.has(i)) mark.add(i);
  }
  const out = Buffer.from(d);
  for (const i of mark) out.fill(0, i * 4, i * 4 + 4);
  for (const i of mark) if (i >= up * W) d.copy(out, (i - up * W) * 4, i * 4, i * 4 + 4);
  console.log(name, "mark pixels", mark.size, "lost off the top", [...mark].filter((i) => i < up * W).length);
  await sharp(out, raw).png().toFile(`${dir}${name}-hat.png`);
}));
