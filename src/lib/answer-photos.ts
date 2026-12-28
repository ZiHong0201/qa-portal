// Photos of a student's written working (a Maths solution on paper), sent as
// the answer to a PHOTO or BOTH question. Shared by the browser and server.
//
// Each photo is cropped to the page and made black and white on the phone (see
// photo-scan.ts), then goes straight to the portal's public Blob store (see
// api/answer-photos/upload). They are kept only until a month after the answer
// is marked.

export const ANSWER_PHOTO_FOLDER = "answers";
export const MAX_ANSWER_PHOTOS = 3;
/** A scan is usually 20-60 KB; this only stops a raw photo. */
export const MAX_ANSWER_PHOTO_BYTES = 1024 * 1024;
/** Days after marking that a photo is deleted. */
export const ANSWER_PHOTO_RETENTION_DAYS = 30;

export type AnswerMode = "TEXT" | "PHOTO" | "BOTH";

export const ANSWER_MODES: { value: AnswerMode; label: string; note: string }[] = [
  { value: "TEXT", label: "Typed", note: "Student types the answer" },
  { value: "PHOTO", label: "Photo of working", note: "Student photographs their working on paper" },
  { value: "BOTH", label: "Typed + photo", note: "Final answer typed, working as a photo" },
];

export function parseAnswerMode(value: unknown): AnswerMode {
  return value === "PHOTO" || value === "BOTH" ? value : "TEXT";
}

export const needsPhoto = (mode: AnswerMode) => mode !== "TEXT";
export const needsText = (mode: AnswerMode) => mode !== "PHOTO";

/** The Blob pathname a student's photo for a question is uploaded under. */
export function answerPhotoPath(studentId: string, questionId: string, type: "png" | "jpg"): string {
  return `${ANSWER_PHOTO_FOLDER}/${studentId}/${questionId}.${type}`;
}

/**
 * Whether a URL is a photo this student uploaded (for this question, when
 * given) to the portal's Blob store. Stops an answer from pointing at someone
 * else's photo, or at any other address on the internet.
 */
export function isOwnAnswerPhotoUrl(url: string, studentId: string, questionId?: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  if (parsed.protocol !== "https:" || !parsed.hostname.endsWith(".public.blob.vercel-storage.com")) {
    return false;
  }
  const prefix = `/${ANSWER_PHOTO_FOLDER}/${studentId}/`;
  if (!parsed.pathname.startsWith(prefix)) return false;
  if (questionId === undefined) return true;
  // "<questionId>-<random suffix>.png": the id must be whole, not the start
  // of a longer one.
  const file = parsed.pathname.slice(prefix.length);
  return file.startsWith(`${questionId}-`) || file === `${questionId}.png` || file === `${questionId}.jpg`;
}
