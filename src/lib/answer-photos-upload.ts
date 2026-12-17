// Browser side of a photo answer: shrink the camera photo, then upload it
// straight to Blob (see api/answer-photos/upload). Only its address is sent
// with the answer.

import { upload } from "@vercel/blob/client";
import { answerPhotoPath } from "@/lib/answer-photos";

/** Long edge of the shrunk photo: enough to read handwriting when zoomed. */
const MAX_EDGE = 1600;
const JPEG_QUALITY = 0.72;

/**
 * A phone photo (often 3-5 MB, sometimes 12 MP) as a JPEG of at most
 * MAX_EDGE pixels on its long side, usually 200-400 KB. The EXIF rotation is
 * applied first, so a photo taken in portrait stays upright.
 */
export async function shrinkPhoto(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not read the photo.");
  // White behind it, in case the picked image has transparency (a PNG).
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Could not read the photo."))),
      "image/jpeg",
      JPEG_QUALITY
    )
  );
}

/** Shrinks and uploads one photo; returns its public Blob address. */
export async function uploadAnswerPhoto(
  file: File,
  studentId: string,
  questionId: string,
  onProgress?: (pct: number) => void
): Promise<string> {
  const shrunk = await shrinkPhoto(file);
  const blob = await upload(answerPhotoPath(studentId, questionId), shrunk, {
    access: "public",
    handleUploadUrl: "/api/answer-photos/upload",
    contentType: "image/jpeg",
    onUploadProgress: onProgress ? ({ percentage }) => onProgress(Math.round(percentage)) : undefined,
  });
  return blob.url;
}
