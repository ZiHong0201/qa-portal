// Browser side of a picture for the background designs: turned into a small
// see-through square before it is sent, so it looks right as it falls and
// costs a phone next to nothing to load, however big the file picked was.

/** Edge of the finished square: sharp at the largest size drawn, on a 3x phone. */
const EDGE = 160;
/** Worked at this size, so the cut edge is smooth once shrunk. */
const WORK = 480;

/** How the picture was made to stand on its own. */
export type Cut = "clear" | "removed" | "circle" | "whole";

const distance = (d: Uint8ClampedArray, i: number, [r, g, b]: number[]) =>
  Math.hypot(d[i] - r, d[i + 1] - g, d[i + 2] - b);

/** Clears the plain colour around the subject, working in from the edges so the same colour inside it stays. */
function clearAround(image: ImageData, ground: number[]) {
  const { width: w, height: h, data } = image;
  const seen = new Uint8Array(w * h);
  const queue: number[] = [];
  const visit = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const p = y * w + x;
    if (seen[p]) return;
    seen[p] = 1;
    const far = distance(data, p * 4, ground);
    if (far < 42) {
      data[p * 4 + 3] = 0;
      queue.push(p);
    } else if (far < 90) {
      // The blend between subject and ground: part see-through.
      data[p * 4 + 3] = Math.round(((far - 42) / 48) * 255);
    }
  };
  for (let x = 0; x < w; x++) {
    visit(x, 0);
    visit(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    visit(0, y);
    visit(w - 1, y);
  }
  while (queue.length) {
    const p = queue.pop()!;
    const [x, y] = [p % w, (p / w) | 0];
    visit(x - 1, y);
    visit(x + 1, y);
    visit(x, y - 1);
    visit(x, y + 1);
  }
}

/** The box around everything that shows, or null for a picture with nothing left. */
function visibleBox({ width: w, height: h, data }: ImageData) {
  let [left, top, right, bottom] = [w, h, -1, -1];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] < 24) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  return right < 0 ? null : { left, top, w: right - left + 1, h: bottom - top + 1 };
}

function canvasOf(w: number, h: number) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("No canvas");
  ctx.imageSmoothingQuality = "high";
  return { canvas, ctx };
}

/**
 * A picture that already has a clear background is only shrunk. One on a plain
 * colour has that taken away; a photo that fills its frame is cut to a circle.
 * With `cutOut` off it is kept whole. Throws if the browser cannot open it.
 */
export async function cutOutPicture(file: File, cutOut: boolean): Promise<{ file: File; cut: Cut }> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, WORK / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));
  const work = canvasOf(w, h);
  work.ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  const image = work.ctx.getImageData(0, 0, w, h);

  const edge: number[] = [];
  for (let x = 0; x < w; x++) edge.push(x * 4, ((h - 1) * w + x) * 4);
  for (let y = 0; y < h; y++) edge.push(y * w * 4, (y * w + w - 1) * 4);
  const clearAlready = edge.filter((i) => image.data[i + 3] < 200).length > edge.length * 0.2;

  let cut: Cut = "whole";
  if (clearAlready) {
    cut = "clear";
  } else if (cutOut) {
    // The middle value of each colour along the edge: a stray subject touching it does not shift it.
    const ground = [0, 1, 2].map((c) => edge.map((i) => image.data[i + c]).sort((a, b) => a - b)[edge.length >> 1]);
    const plain = edge.filter((i) => distance(image.data, i, ground) < 42).length > edge.length * 0.85;
    if (plain) {
      const before = image.data.slice();
      clearAround(image, ground);
      const left = visibleBox(image);
      if (left && left.w * left.h > w * h * 0.02) cut = "removed";
      else image.data.set(before); // All one colour: nothing to cut out.
    } else {
      cut = "circle";
    }
  }
  work.ctx.putImageData(image, 0, 0);

  const out = canvasOf(EDGE, EDGE);
  if (cut === "circle") {
    const side = Math.min(w, h);
    out.ctx.beginPath();
    out.ctx.arc(EDGE / 2, EDGE / 2, EDGE / 2 - 1, 0, Math.PI * 2);
    out.ctx.clip();
    out.ctx.drawImage(work.canvas, (w - side) / 2, (h - side) / 2, side, side, 0, 0, EDGE, EDGE);
  } else {
    const box = visibleBox(image);
    if (!box) throw new Error("The picture is empty");
    const fit = EDGE / Math.max(box.w, box.h);
    const [dw, dh] = [box.w * fit, box.h * fit];
    out.ctx.drawImage(work.canvas, box.left, box.top, box.w, box.h, (EDGE - dw) / 2, (EDGE - dh) / 2, dw, dh);
  }

  const toBlob = (type: string) => new Promise<Blob | null>((resolve) => out.canvas.toBlob(resolve, type, 0.9));
  // Safari cannot write WebP and hands back a PNG, which is as good at this size.
  const blob = (await toBlob("image/webp")) ?? (await toBlob("image/png"));
  if (!blob) throw new Error("Could not prepare the picture");
  const name = `picture.${blob.type === "image/webp" ? "webp" : "png"}`;
  return { file: new File([blob], name, { type: blob.type }), cut };
}
