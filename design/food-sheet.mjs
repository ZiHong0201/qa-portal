// Six foods in one picture = 1 generation.  node --env-file=.env.local design/food-sheet.mjs <out.png> <seed>
import fs from "node:fs";
const [out, seed] = process.argv.slice(2), api = "https://api.pixellab.ai/v2";
if (fs.existsSync(out)) throw new Error("already made, not spending another generation");
const headers = { Authorization: `Bearer ${process.env.PIXELLAB_API_KEY.trim()}`, "Content-Type": "application/json" };
const call = async (p, body) => { const r = await fetch(api + p, { method: body ? "POST" : "GET", headers, body: body && JSON.stringify(body) }); const t = await r.text(); if (!r.ok) throw new Error(`${r.status} ${t.slice(0, 300)}`); return JSON.parse(t); };
const left = async () => (await call("/balance")).subscription.generations;
const find = (v) => { if (!v || typeof v !== "object") return null; if (typeof v.base64 === "string") return v.base64; for (const x of Object.values(v)) { const f = find(x); if (f) return f; } return null; };
console.log("before", await left());
let j = await call("/create-image-pixen", {
  description: "Sprite sheet of six separate cute food items, evenly spaced in a grid of three columns and two rows with wide empty gaps, plain background. Top row: a plate of nasi lemak with white rice, half a boiled egg, cucumber slices and red sambal; three satay meat skewers; a golden crescent-shaped curry puff pastry. Bottom row: a slice of red watermelon; a round chocolate chip cookie; a bowl of colourful shaved ice dessert with red and green syrup. Thick black outlines, bright colours, simple clean shading, no text, no characters.",
  image_size: { width: 192, height: 128 }, outline: "single color black outline", detail: "medium detail", no_background: true, seed: +seed });
for (let i = 0; !find(j) && j.background_job_id && i < 60; i++) { await new Promise((r) => setTimeout(r, 2000)); const s = await call(`/background-jobs/${j.background_job_id}`); if (s.status === "failed") throw new Error(JSON.stringify(s).slice(0, 300)); if (s.status === "completed") j = s; }
fs.writeFileSync(out, Buffer.from(find(j).replace(/^data:[^,]+,/, ""), "base64"));
console.log("after", await left());
