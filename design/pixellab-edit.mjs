// One front-view edit = 1 PixelLab generation.
// node --env-file=.env.local design/pixellab-edit.mjs <source.png> <out.png> <seed> "<what to change>"
import fs from "node:fs";
const api = "https://api.pixellab.ai/v2";
const headers = { Authorization: `Bearer ${process.env.PIXELLAB_API_KEY.trim()}`, "Content-Type": "application/json" };
const call = async (path, body) => {
  const r = await fetch(api + path, { method: body ? "POST" : "GET", headers, body: body && JSON.stringify(body) });
  const t = await r.text();
  if (!r.ok) throw new Error(`${r.status} ${t.slice(0, 400)}`);
  return JSON.parse(t);
};
const balance = async () => console.log("balance", JSON.stringify(await call("/balance")));
const findImage = (v) => {
  if (!v || typeof v !== "object") return null;
  if (typeof v.base64 === "string") return v.base64;
  for (const x of Object.values(v)) { const f = findImage(x); if (f) return f; }
  return null;
};
const [src, out, seed, description] = process.argv.slice(2);
await balance();
if (src) {
  if (fs.existsSync(out)) throw new Error(`${out} already exists, not spending a generation on it`);
  const job = await call("/edit-image-pixen", { image: { type: "base64", base64: fs.readFileSync(src).toString("base64") }, description, seed: +seed, no_background: true });
  console.log("job", job.background_job_id);
  for (let i = 0; ; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    const j = await call(`/background-jobs/${job.background_job_id}`);
    if (j.status === "completed") {
      const b64 = findImage(j.last_response);
      if (!b64) throw new Error(`finished without an image: ${JSON.stringify(j).slice(0, 500)}`);
      fs.writeFileSync(out, Buffer.from(b64.replace(/^data:[^,]+,/, ""), "base64"));
      console.log("saved", out, JSON.stringify(j.usage ?? ""));
      break;
    }
    if (j.status === "failed" || i > 150) throw new Error(JSON.stringify(j).slice(0, 500));
  }
  await balance();
}
