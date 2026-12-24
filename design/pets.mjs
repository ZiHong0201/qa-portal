// Every pet that has a picture so far. The scripts that draw moods, hats, rare
// colours and eating work through this list, so a new pet only needs its picture:
//   node design/hat-kids.mjs; node design/recolour.mjs; node design/faces.mjs; node design/eating.mjs; node design/export-to-portal.mjs
import fs from "node:fs";
const D = "design/pixellab/";

/** Each element's animals, by picture name. The first ones are named after their element. */
export const ART = {
  earth: ["earth", "mousedeer", "koala"],
  water: ["water", "seal", "axolotl"],
  fire: ["fire", "tiger", "dragon"],
  electricity: ["electricity", "squirrel", "hedgehog"],
  gravity: ["gravity", "cat", "bat"],
};

/** { name, element, evolved } - its picture is kids/<name>.png. */
export const PETS = [];
for (const [element, names] of Object.entries(ART)) for (const art of names) {
  if (fs.existsSync(`${D}kids/${art}.png`)) PETS.push({ name: art, art, element, evolved: false });
  if (fs.existsSync(`${D}evolved/${art}.png`)) {
    fs.copyFileSync(`${D}evolved/${art}.png`, `${D}kids/${art}-evolved.png`);
    PETS.push({ name: `${art}-evolved`, art, element, evolved: true });
  }
}
