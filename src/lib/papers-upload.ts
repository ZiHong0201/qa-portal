// Browser side of a past paper upload, shared by the single-paper form and
// the bulk upload. PDFs go from the browser straight to the papers' private
// Blob store (Vercel refuses request bodies over about 4.5 MB, and scans are
// often bigger); only their addresses are then sent to the server.

import { upload } from "@vercel/blob/client";
import { formatBytes, MAX_PDF_BYTES, PAPER_BLOB_FOLDER } from "@/lib/papers";

/** A Blob pathname for an uploaded PDF: the papers folder, a tidy filename. */
function blobPathFor(file: File): string {
  const base = file.name.replace(/\.pdf$/i, "").replace(/[^A-Za-z0-9._-]+/g, "-").slice(0, 80) || "paper";
  return `${PAPER_BLOB_FOLDER}/${base}.pdf`;
}

/** Why this file cannot be uploaded as a paper, or null if it can. */
export function checkPdf(file: File, label: string): string | null {
  if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
    return `The ${label} must be a PDF.`;
  }
  if (file.size > MAX_PDF_BYTES) {
    return `The ${label} is ${formatBytes(file.size)}; the limit is ${formatBytes(MAX_PDF_BYTES)}.`;
  }
  return null;
}

/** Uploads one PDF and returns its private Blob address. */
export async function uploadPaperPdf(file: File, onProgress?: (pct: number) => void): Promise<string> {
  const blob = await upload(blobPathFor(file), file, {
    access: "private",
    handleUploadUrl: "/api/papers/upload",
    contentType: "application/pdf",
    // Big scans go up in parallel parts, each retried on its own.
    multipart: file.size > 8 * 1024 * 1024,
    onUploadProgress: onProgress ? ({ percentage }) => onProgress(Math.round(percentage)) : undefined,
  });
  return blob.url;
}
