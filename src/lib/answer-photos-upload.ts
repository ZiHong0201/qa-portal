// Browser side of a photo answer: upload the finished scan (photo-scan-canvas)
// straight to Blob (see api/answer-photos/upload). Only its address is sent
// with the answer.

import { upload } from "@vercel/blob/client";
import { answerPhotoPath } from "@/lib/answer-photos";

/** Uploads one scan; returns its public Blob address. */
export async function uploadAnswerPhoto(
  scan: Blob,
  studentId: string,
  questionId: string,
  onProgress?: (pct: number) => void
): Promise<string> {
  const type = scan.type === "image/png" ? "png" : "jpg";
  const blob = await upload(answerPhotoPath(studentId, questionId, type), scan, {
    access: "public",
    handleUploadUrl: "/api/answer-photos/upload",
    contentType: scan.type,
    onUploadProgress: onProgress ? ({ percentage }) => onProgress(Math.round(percentage)) : undefined,
  });
  return blob.url;
}
