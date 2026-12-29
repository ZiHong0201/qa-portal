// Browser side of a photo answer: send the finished scan (photo-scan-canvas)
// to the portal, which keeps it (see api/answer-photos/upload). Only its
// address is sent with the answer.

/** Why a photo didn't upload: no connection, logged out, or the portal's own fault. */
export type UploadProblem = "connection" | "login" | "portal";

export class UploadError extends Error {
  constructor(readonly problem: UploadProblem) {
    super(`Photo upload failed: ${problem}`);
  }
}

/** Long enough for a scan on a very slow connection; without it a stalled one hangs for good. */
const TIMEOUT_MS = 60_000;

/** Uploads one scan; returns its public address. Throws an UploadError. */
export function uploadAnswerPhoto(
  scan: Blob,
  questionId: string,
  onProgress?: (pct: number) => void
): Promise<string> {
  // XMLHttpRequest, because fetch can't report how much has been sent.
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    const fail = (problem: UploadProblem) => reject(new UploadError(problem));
    request.open("POST", `/api/answer-photos/upload?question=${encodeURIComponent(questionId)}`);
    request.setRequestHeader("Content-Type", scan.type || "application/octet-stream");
    request.timeout = TIMEOUT_MS;
    request.upload.onprogress = (e) => {
      if (e.lengthComputable && e.total > 0) onProgress?.(Math.round((e.loaded / e.total) * 100));
    };
    request.onerror = request.ontimeout = request.onabort = () => fail("connection");
    request.onload = () => {
      if (request.status === 401) return fail("login");
      try {
        const { url } = JSON.parse(request.responseText) as { url?: unknown };
        if (request.status === 200 && typeof url === "string") return resolve(url);
      } catch {
        // Not the portal's own reply; handled as its fault below.
      }
      fail("portal");
    };
    request.send(scan);
  });
}
