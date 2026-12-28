// The browser half of the photo scan (see photo-scan.ts): reads the photo the
// student took, and saves the finished scan. The photo itself stays on the
// phone; only the scan it returns is ever uploaded.

import {
  blackAndWhite,
  findPaper,
  FIND_EDGE,
  flatten,
  toSmallPng,
  type Point,
  type Quad,
} from "@/lib/photo-scan";

/** The photo is worked on at this size: sharper than the scan needs, light enough for an old phone. */
const WORK_EDGE = 2000;
/** Long side of the scan. Small handwriting on a full A4 page still reads at this size. */
const SCAN_EDGE = 1400;

function canvasOf(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Could not read the photo.");
  return { canvas, ctx };
}

function shrunk(source: CanvasImageSource, width: number, height: number, edge: number) {
  const scale = Math.min(1, edge / Math.max(width, height));
  const { canvas, ctx } = canvasOf(width * scale, height * scale);
  // White behind it, in case the picked image has transparency (a PNG).
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/** The photo, upright and at working size. Throws when the phone can't read the file. */
export async function openPhoto(file: Blob): Promise<HTMLCanvasElement> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const canvas = shrunk(bitmap, bitmap.width, bitmap.height, WORK_EDGE);
    bitmap.close();
    return canvas;
  } catch {
    // Older Safari has no createImageBitmap for files; an <img> also turns the photo upright.
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return shrunk(img, img.naturalWidth, img.naturalHeight, WORK_EDGE);
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

const pixelsOf = (canvas: HTMLCanvasElement) =>
  canvas.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, canvas.width, canvas.height);

/** The corners of the page in the photo, or null when it can't tell. */
export function findPage(photo: HTMLCanvasElement): Quad | null {
  const small = shrunk(photo, photo.width, photo.height, FIND_EDGE);
  const quad = findPaper(pixelsOf(small));
  if (!quad) return null;
  const scale = photo.width / small.width;
  const within = (v: number, max: number) => Math.min(max, Math.max(0, v * scale));
  return quad.map(([x, y]): Point => [within(x, photo.width), within(y, photo.height)]) as Quad;
}

/** The photo turned a quarter clockwise. */
export function turnPhoto(photo: HTMLCanvasElement): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(photo.height, photo.width);
  ctx.translate(canvas.width, 0);
  ctx.rotate(Math.PI / 2);
  ctx.drawImage(photo, 0, 0);
  return canvas;
}

async function deflate(raw: Uint8Array<ArrayBuffer>): Promise<Uint8Array> {
  const stream = new Blob([raw]).stream().pipeThrough(new CompressionStream("deflate"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** The page inside the corners, flat, black on white, and as small a file as it can be. */
export async function makeScan(photo: HTMLCanvasElement, corners: Quad, darker: boolean): Promise<Blob> {
  const page = flatten(pixelsOf(photo), corners, SCAN_EDGE);
  blackAndWhite(page, darker);
  if (typeof CompressionStream !== "undefined") {
    return new Blob([await toSmallPng(page, deflate)], { type: "image/png" });
  }
  // A phone from before 2023: a JPEG, still far smaller than the photo.
  const { canvas, ctx } = canvasOf(page.width, page.height);
  const image = ctx.createImageData(page.width, page.height);
  image.data.set(page.data);
  ctx.putImageData(image, 0, 0);
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Could not save the scan."))),
      "image/jpeg",
      0.5
    )
  );
}
