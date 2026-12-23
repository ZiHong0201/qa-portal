// Every item on every pet, plus a last row of mixed outfits -> design/pixellab/wardrobe.png
import sharp from "sharp";
const d = "design/pixellab/", c = 200, L = [];
const pets = ["earth", "water", "fire", "electricity", "gravity"];
const items = ["cape", "scarf", "glasses", "backpack", "labcoat", "gradcap"];
// Drawn bottom to top.
const mixes = [["labcoat", "glasses"], ["backpack", "scarf"], ["cape", "gradcap"], ["labcoat", "scarf", "glasses", "gradcap"], ["cape", "glasses", "gradcap"]];
const layer = (n, e) => `${d}clothes/${n}${n === "glasses" && e === "gravity" ? "-gravity" : ""}.png`;
const rows = [...items.map((n) => pets.map(() => [n])), mixes];
for (const [y, row] of rows.entries()) for (const [x, worn] of row.entries()) {
  const e = pets[x], dressed = await sharp(`${d}kids/${e}${worn.includes("gradcap") ? "-hat" : ""}.png`).composite(worn.map((n) => ({ input: layer(n, e) }))).png().toBuffer();
  L.push({ input: await sharp(dressed).resize(192, 192, { kernel: "nearest" }).png().toBuffer(), left: x * c + 4, top: y * c + 4 });
}
await sharp({ create: { width: c * 5, height: c * rows.length, channels: 3, background: "#fff" } }).composite(L).png().toFile(d + "wardrobe.png");
