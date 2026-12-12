// Generates YH Ideal Academy's home-screen and tab icons: "YH" in the logo's
// silver on its navy, until the real logo arrives (then point this at it).
//
// Full-bleed squares: launchers and iOS round the corners themselves, and the
// maskable pair keeps the letters inside the middle 80% Android may crop to.
//
// Re-run: node scripts/generate-brand-icons.mjs
import sharp from "sharp";
import fs from "fs";
import path from "path";

const OUT_DIR = "public/brands";
const NAVY = "#1B2B4B";

function svg(size, scale) {
  // Letters sized to the square; `scale` shrinks them for the maskable safe zone.
  const font = Math.round(size * 0.42 * scale);
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
  <defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#E4E8EE"/><stop offset="1" stop-color="#A9B2C0"/>
  </linearGradient></defs>
  <rect width="100%" height="100%" fill="${NAVY}"/>
  <text x="50%" y="50%" dy="0.35em" text-anchor="middle" fill="url(#s)"
    font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="${font}">YH</text>
</svg>`);
}

async function write(file, size, scale = 1) {
  await sharp(svg(size, scale)).png().toFile(path.join(OUT_DIR, file));
  console.log(`${file.padEnd(34)} ${size}x${size}`);
}

fs.mkdirSync(OUT_DIR, { recursive: true });
await write("yhideal-icon-192.png", 192);
await write("yhideal-icon-512.png", 512);
await write("yhideal-icon-maskable-192.png", 192, 0.8);
await write("yhideal-icon-maskable-512.png", 512, 0.8);
await write("yhideal-apple-touch-icon.png", 180);
