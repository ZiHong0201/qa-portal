// Asks for the PixelLab key without showing it, and saves it in .env.local.
import fs from "node:fs";
const file = new URL("../.env.local", import.meta.url);
let key = "";
process.stdout.write("\nPaste your PixelLab key here (it stays hidden), then press Enter: ");
process.stdin.setRawMode(true).setEncoding("utf8").on("data", (chunk) => {
  for (const c of chunk.replace(/\x1b\[20[01]~/g, "")) {
    if (c === "\x03") { console.log("\nCancelled, nothing saved."); process.exit(1); }
    if (c === "\r" || c === "\n") {
      if (!/^[\w.-]{16,}$/.test(key)) { console.log("\nThat does not look like a key, nothing saved. Paste it again:"); key = ""; continue; }
      const kept = fs.readFileSync(file, "utf8").split(/\r?\n/).filter((l) => !l.startsWith("PIXELLAB_API_KEY=")).join("\n").trimEnd();
      fs.writeFileSync(file, `${kept}\nPIXELLAB_API_KEY=${key}\n`);
      console.log(`\nSaved (${key.length} characters). You can go back to Claude now.`);
      process.exit(0);
    }
    if (c === "\x7f" || c === "\b") key = key.slice(0, -1);
    else if (c > " ") key += c;
  }
});
