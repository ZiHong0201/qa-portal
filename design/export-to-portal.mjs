// Writes the finished sprites into public/pet, ready for the portal.
//   (<element> stands for any pet in design/pets.mjs; an evolved one is <pet>-evolved and has no -hat files)
//   pets/<element>[-rare]-<content|happy|sad|tired>.png   whole pet
//   faces/<same names>.png and faces/<element>-egg.png    cropped to the head, for icon sizes
//   pets also has <element>[-rare]-hat-<mood>.png, the head mark raised to clear a hat
//   eggs/<element>.png, clothes/<item>.png, clothes/alone/<item>.png, food/<item>.png
//   house/<piece>.png                                     the Pet House: room, furniture, ball, heart
//   status/<hunger|health|mood>.png, status/block-<same|empty>.png   the status bars' icons and blocks
//   scroll/<question|roll|paper|evolved>.png                 the "?" and the rules scroll
//   eating/<element>[-rare][-hat|-<food>].png             nine frames side by side: the pet, or the food and paws
// Each source pixel becomes an 8px block, so browsers can shrink the picture
// smoothly to any size without dropping pixels.
import fs from "node:fs";
import sharp from "sharp";
import { PETS } from "./pets.mjs";
const D = "design/pixellab/", OUT = "public/pet/", BLOCK = 8;
fs.rmSync(OUT, { recursive: true, force: true });
for (const d of ["pets", "faces", "eggs", "house", "clothes", "food", "eating", "status", "clothes/alone", "scroll"]) fs.mkdirSync(OUT + d, { recursive: true });
const save = async (input, name, box, block = BLOCK) => {
  const cut = box ? await sharp(input).extract(box).png().toBuffer() : input;
  const { width, height } = await sharp(cut).metadata();
  await sharp(cut).resize(width * block, height * block, { kernel: "nearest" }).png({ compressionLevel: 9, palette: true }).toFile(OUT + name);
};
const HEAD = { left: 12, top: 6, width: 40, height: 40 }, SHELL = { left: 8, top: 9, width: 48, height: 48 };
const jobs = [];
for (const e of ["earth", "water", "fire", "electricity", "gravity"]) jobs.push(save(`${D}eggs/${e}.png`, `eggs/${e}.png`), save(`${D}eggs/${e}.png`, `faces/${e}-egg.png`, SHELL));
for (const { name: e, evolved } of PETS) {
  for (const r of ["", "-rare"]) {
    for (const mood of ["content", "happy", "sad", "tired"]) {
      const dress = (hat) => { const base = sharp(`${D}kids/${e}${r}${hat}.png`); return (mood === "content" ? base : base.composite([{ input: `${D}faces/${e}${r}-${mood}.png` }])).png().toBuffer(); };
      const pet = await dress("");
      if (!evolved) { const hatted = await dress("-hat"); jobs.push(save(hatted, `pets/${e}${r}-hat-${mood}.png`), save(hatted, `faces/${e}${r}-hat-${mood}.png`, HEAD)); }
      jobs.push(save(pet, `pets/${e}${r}-${mood}.png`), save(pet, `faces/${e}${r}-${mood}.png`, HEAD));
    }
  }
}
for (const c of ["cape", "scarf", "glasses", "glasses-gravity", "backpack", "labcoat", "gradcap", "santahat", "xmasshirt"]) jobs.push(save(`${D}clothes/${c}.png`, `clothes/${c}.png`));
// The same clothes with no pet in them, for the shop.
for (const f of fs.readdirSync(D + "clothes/alone")) jobs.push(save(`${D}clothes/alone/${f}`, `clothes/alone/${f}`));
for (const f of ["nasi-lemak", "satay", "croissant", "watermelon", "cookie", "ais-kacang"]) jobs.push(save(`${D}food/${f}.png`, `food/${f}.png`));
for (const f of ["room", "lights", "picture", "bookshelf", "lamp", "desk", "rug", "bed", "plant", "beanbag", "ball", "heart"]) jobs.push(save(`${D}furniture/${f}.png`, `house/${f}.png`, null, 6));
for (const f of fs.readdirSync(D + "status")) jobs.push(save(`${D}status/${f}`, `status/${f}`, null, 6));
for (const f of fs.readdirSync(D + "scroll")) jobs.push(save(`${D}scroll/${f}`, `scroll/${f}`));
// Nine frames side by side, so smaller blocks do.
for (const f of fs.readdirSync(D + "eating")) jobs.push(save(`${D}eating/${f}`, `eating/${f}`, null, 5));
await Promise.all(jobs);
// Tells the portal which pets it can hand out, and which can evolve.
const list = (evolved) => JSON.stringify(PETS.filter((p) => p.evolved === evolved).map((p) => p.art)).replaceAll(",", ", ");
fs.writeFileSync("src/lib/pet-drawn.ts", `// Written by design/export-to-portal.mjs: the pets that have pictures so far.
export const DRAWN: readonly string[] = ${list(false)};
export const DRAWN_EVOLVED: readonly string[] = ${list(true)};
`);
