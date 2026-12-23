// Browser side of an image sent with a form (announcement images, gifts,
// question diagrams). Vercel refuses any request over about 4.5 MB before our
// own code runs, so the admin would get a "page couldn't load" screen rather
// than a message. Big pictures are therefore shrunk before they are sent.

/** Pictures up to this size are sent exactly as they are. */
const LEAVE_ALONE_BYTES = 1.5 * 1024 * 1024;
/** The most a picture may weigh and still fit with the rest of the form. */
const MAX_BYTES = 4 * 1024 * 1024;
/** Long edge of a shrunk picture: sharp on any screen. */
const MAX_EDGE = 2000;
const QUALITY = 0.88;

const toBlob = (canvas: HTMLCanvasElement, type: string) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, QUALITY));

async function shrink(file: File): Promise<File> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No canvas");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

  // WebP keeps a see-through background. Safari cannot write it and hands back
  // a PNG instead, so there it is a JPEG, on white.
  let blob = await toBlob(canvas, "image/webp");
  if (blob?.type !== "image/webp") {
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    blob = await toBlob(canvas, "image/jpeg");
  }
  bitmap.close();
  if (!blob) throw new Error("Could not shrink the picture");
  const name = file.name.replace(/\.[^.]+$/, "") + (blob.type === "image/webp" ? ".webp" : ".jpg");
  return new File([blob], name, { type: blob.type });
}

/**
 * Puts a picked, dropped or pasted picture in the form's file box, shrunk if
 * it is big. Returns what was put there, or an error to show; on an error the
 * box is left empty.
 */
export async function setImageInput(input: HTMLInputElement, file: File): Promise<{ file: File } | { error: string }> {
  let ready = file;
  if (file.size > LEAVE_ALONE_BYTES) {
    // Holds back a Save pressed while the picture is still being shrunk.
    input.value = "";
    input.setCustomValidity("The picture is still being prepared.");
    try {
      const smaller = await shrink(file);
      if (smaller.size < file.size) ready = smaller;
    } catch {
      // Not a picture the browser can open: sent as it is, if it fits.
    } finally {
      input.setCustomValidity("");
    }
  }
  if (ready.size > MAX_BYTES) {
    input.value = "";
    return { error: "That picture is too big to upload. Try a smaller one, or save it as a JPEG first." };
  }
  const transfer = new DataTransfer();
  transfer.items.add(ready);
  input.files = transfer.files;
  return { file: ready };
}
