// The collectible pets' pictures, made at most five a day (1 PixelLab generation each).
//   node --env-file=.env.local design/collection-art.mjs         makes the next ones still missing
//   node design/collection-art.mjs --list                        what is done and what is left, free
//   node design/collection-art.mjs --sheet                       design/pixellab/collection-sheet.png, free
// To redo one, move its picture away first. Each keeps the face and body where
// they are on the first five pets, so the clothes, moods and eating still fit.
import fs from "node:fs";
import { spawnSync } from "node:child_process";
import sharp from "sharp";
const D = "design/pixellab/", A_DAY = 5;

const young = (from, name, what) => ({ from: `kids/${from}`, to: `kids/${name}`, prompt: `turn this cub into a cute ${what}. Keep the exact same pose, body position and size, the same big eyes, mouth and front-facing face in the same place, same pixel art style and dark outline` });
const grown = (name, what) => ({ from: `kids/${name}`, to: `evolved/${name}`, prompt: `evolve this ${name} into its powerful evolved form: keep the exact same face, eyes, head and body position and size, ${what}` });

const JOBS = [
  young("earth", "mousedeer", "baby mousedeer with slim tall ears, reddish brown fur, white throat stripes and belly, tiny hooves, short tail, and a green leaf sprout on its head"),
  young("water", "seal", "baby seal with no ears, smooth pale grey-blue fur with darker spots, whiskers, small flippers for arms, a flipper tail, and a water drop floating above its head"),
  young("fire", "tiger", "Malayan tiger cub with round ears, orange fur, bold black stripes, white cheeks and belly, a striped tail, and a flame floating above its head"),
  young("electricity", "squirrel", "baby squirrel with small tufted ears, yellow and cream fur, a huge curled fluffy tail with a lightning bolt mark, and small golden lightning bolts above its ears"),
  young("gravity", "cat", "black-purple kitten with pointed ears, pink inner ears, lilac belly, a long curled tail with a star on the tip, and a small crescent moon floating above its head"),
  young("earth", "koala", "baby koala with big round fluffy ears, grey-green fur, a cream belly, a large dark nose, and a green leaf sprout on its head"),
  young("water", "axolotl", "baby axolotl with three frilly pink gills on each side of its head, pale aqua skin, pink cheeks, a finned tail, and a water drop floating above its head"),
  young("fire", "dragon", "baby dragon with two small horns, red-orange scales, a cream belly, tiny wings, a pointed tail, and a flame floating above its head"),
  young("electricity", "hedgehog", "baby hedgehog with small round ears, short spiky white and blue quills around its head and back, a cream face and belly, and small golden lightning bolts above its head"),
  young("gravity", "bat", "baby bat with very large pointed ears, dark violet fur, a lilac belly, small folded wings at its sides, and a small crescent moon floating above its head"),
  grown("mousedeer", "add a collar of green leaves and white flowers, small leafy wooden antlers, glowing green leaf markings on the arms, a bigger leafy tail, a blooming flower sprout on the head"),
  grown("seal", "add a collar of white sea foam and ice crystals, a small coral crown, glowing aqua wave markings on the arms, a bigger splashing water tail fin, a larger water drop above the head"),
  grown("tiger", "add a blazing flame mane around the neck and cheeks, glowing golden stripes, a bigger tail with a burning tip, a larger flame above the head"),
  grown("squirrel", "add a spiky yellow and white lightning mane, bigger golden lightning bolt antlers, a second bigger tail crackling with lightning, glowing bolt markings on the arms"),
  grown("cat", "add a starry galaxy fur collar, a bigger swirling galaxy tail with stars, small floating planets beside the body, glowing star markings on the arms, a larger crescent moon above the head"),
  grown("koala", "add a thick collar of moss and eucalyptus leaves, small branches with leaves beside the ears, glowing green leaf markings on the arms, a blooming flower sprout on the head"),
  grown("axolotl", "add bigger glowing coral gills, a collar of flowing water waves, glowing aqua markings on the arms, a bigger flowing tail fin, a larger water drop above the head"),
  grown("dragon", "add bigger golden horns, larger flame-edged wings behind the body, a flame mane, a bigger tail with a burning tip, a larger flame above the head"),
  grown("hedgehog", "add longer glowing quills with golden lightning tips, bigger golden lightning bolt antlers, glowing yellow bolt markings on the arms, a lightning collar"),
  grown("bat", "add larger starry galaxy wings spread behind the body, a galaxy fur collar, small floating planets beside the body, glowing star markings on the arms, a larger crescent moon above the head"),
];
const path = (p) => `${D}${p}.png`;
const has = (p) => fs.existsSync(path(p));

if (process.argv.includes("--list")) {
  for (const j of JOBS) console.log(has(j.to) ? "done" : "left", j.to);
} else if (process.argv.includes("--sheet")) {
  // A row to a picture: before, after, then dressed three ways.
  const rows = JOBS.filter((j) => has(j.to)), size = 192, tiles = [];
  const outfits = [[], ["labcoat", "glasses"], ["cape", "scarf"], ["xmasshirt", "santahat"]];
  if (rows.length === 0) throw new Error("Nothing made yet");
  for (const [y, j] of rows.entries()) {
    const looks = [[j.from, []], ...outfits.map((o) => [j.to, o])];
    for (const [x, [pet, wearing]] of looks.entries()) {
      const dressed = await sharp(path(pet)).composite(wearing.map((c) => ({ input: path(`clothes/${c}`) }))).png().toBuffer();
      tiles.push({ input: await sharp(dressed).resize(size, size, { kernel: "nearest" }).png().toBuffer(), left: x * size, top: y * size });
    }
  }
  await sharp({ create: { width: 5 * size, height: rows.length * size, channels: 3, background: "#e8f1f8" } }).composite(tiles).png().toFile(path("collection-sheet"));
  console.log(rows.map((j) => j.to).join("\n"));
} else {
  const today = new Date().toDateString();
  // The pictures PixelLab made today, not the free variations drawn from them.
  const made = [...JOBS.filter((j) => j.to.startsWith("kids/") && has(j.to)).map((j) => path(j.to)), ...fs.readdirSync(D + "evolved").map((f) => `${D}evolved/${f}`)].filter((f) => fs.statSync(f).mtime.toDateString() === today).length;
  const next = JOBS.filter((j) => !has(j.to)).slice(0, Math.max(0, A_DAY - made));
  if (next.length === 0) console.log("Nothing to make today.");
  for (const j of next) {
    if (!has(j.from)) throw new Error(`${j.from} is missing, so ${j.to} cannot be made`);
    // One at a time: PixelLab runs a single job. A failure stops the day.
    const r = spawnSync(process.execPath, ["design/pixellab-edit.mjs", path(j.from), path(j.to), "11", j.prompt], { stdio: "inherit" });
    if (r.status !== 0) process.exit(1);
  }
}
