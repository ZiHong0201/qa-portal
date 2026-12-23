// Cuts food/sheet.png into food/<item>.png, 64x64 each, without the grey ground shadows. Free.
import sharp from "sharp";
const D = "design/pixellab/food/", W = 192, H = 128;
const items = { "nasi-lemak": [8, 13, 63, 43], satay: [70, 11, 57, 53], croissant: [125, 18, 59, 37], watermelon: [11, 60, 56, 59], cookie: [72, 70, 47, 47], "ais-kacang": [126, 59, 55, 58] };
const d = await sharp(D + "sheet.png").ensureAlpha().raw().toBuffer();
// Work inwards from the empty background, clearing shadow grey until an outline stops it.
const shadow = (p) => { const [r, g, b] = d.subarray(p, p + 3); return Math.max(r, g, b) - Math.min(r, g, b) < 14 && r > 45; };
const seen = new Uint8Array(W * H), todo = [];
for (let i = 0; i < W * H; i++) if (!d[i * 4 + 3]) { seen[i] = 1; todo.push(i); }
while (todo.length) {
  const i = todo.pop(), x = i % W;
  for (const n of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (n >= 0 && n < W * H && !seen[n] && shadow(n * 4)) { seen[n] = 1; d[n * 4 + 3] = 0; todo.push(n); }
}
const sheet = await sharp(d, { raw: { width: W, height: H, channels: 4 } }).png().toBuffer();
for (const [name, [left, top, width, height]] of Object.entries(items)) {
  // Keep the biggest joined-up shape only: the box can catch a neighbour's edge.
  const c = await sharp(sheet).extract({ left, top, width, height }).raw().toBuffer(), done = new Uint8Array(width * height);
  let best = [];
  for (let i = 0; i < width * height; i++) {
    if (done[i] || !c[i * 4 + 3]) continue;
    const part = [i];
    done[i] = 1;
    for (let k = 0; k < part.length; k++) for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1]]) {
      const x = (part[k] % width) + dx, y = Math.floor(part[k] / width) + dy, n = y * width + x;
      if (x >= 0 && y >= 0 && x < width && y < height && !done[n] && c[n * 4 + 3]) { done[n] = 1; part.push(n); }
    }
    if (part.length > best.length) best = part;
  }
  const own = new Set(best);
  for (let i = 0; i < width * height; i++) if (!own.has(i)) c[i * 4 + 3] = 0;
  const t = await sharp(await sharp(c, { raw: { width, height, channels: 4 } }).png().toBuffer()).trim().toBuffer({ resolveWithObject: true });
  await sharp({ create: { width: 64, height: 64, channels: 4, background: "#0000" } }).composite([{ input: t.data, left: Math.floor((64 - t.info.width) / 2), top: Math.floor((64 - t.info.height) / 2) }]).png().toFile(`${D}${name}.png`);
}
