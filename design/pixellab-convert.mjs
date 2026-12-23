// node --env-file=.env.local design/pixellab-convert.mjs <source> <out.png> [size=96] [strength=200] [seed=7]
import sharp from "sharp";
const key = process.env.PIXELLAB_API_KEY?.trim();
if (!key) throw new Error("PIXELLAB_API_KEY is missing from .env.local");
const [src, out, size = "96", strength = "200", seed = "7"] = process.argv.slice(2);
const api = "https://api.pixellab.ai/v2", headers = { Authorization: `Bearer ${key}`, "Content-Type": "application/json" };
const balance = async () => JSON.stringify(await (await fetch(`${api}/balance`, { headers })).json());
console.log("before", await balance());
if (src) {
  const n = +size, input = n * 4;
  const image = await sharp(src).resize(input, input, { fit: "contain", background: "#fff" }).png().toBuffer();
  const res = await fetch(`${api}/image-to-pixelart`, { method: "POST", headers, body: JSON.stringify({
    image: { base64: image.toString("base64") }, image_size: { width: input, height: input },
    output_size: { width: n, height: n }, init_image_strength: +strength, seed: +seed }) });
  const text = await res.text();
  if (!res.ok) throw new Error(`${res.status} ${text.slice(0, 500)}`);
  const b64 = JSON.parse(text).image?.base64;
  if (!b64) throw new Error(`No image in reply: ${text.slice(0, 300)}`);
  await sharp(Buffer.from(b64.replace(/^data:[^,]+,/, ""), "base64")).png().toFile(out);
  console.log("saved", out, "\nafter", await balance());
}
