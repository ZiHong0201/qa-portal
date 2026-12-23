// node design/kids-sheet.mjs <out.png> <sprite.png>...   sprites enlarged on day and night backgrounds
import sharp from "sharp";
const [out, ...files] = process.argv.slice(2);
const cell = 300, layers = [];
for (const [row, bg] of ["#ffffff", "#18181b"].entries()) {
  layers.push({ input: { create: { width: cell * files.length, height: cell, channels: 3, background: bg } }, left: 0, top: row * cell });
  for (const [i, f] of files.entries())
    layers.push({ input: await sharp(f).resize(256, 256, { kernel: "nearest" }).png().toBuffer(), left: i * cell + 22, top: row * cell + 22 });
}
await sharp({ create: { width: cell * files.length, height: cell * 2, channels: 3, background: "#fff" } }).composite(layers).png().toFile(out);
