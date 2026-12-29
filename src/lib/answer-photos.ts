// Photos of a student's answers written on paper. Any written question can be
// answered this way, and one photo can hold the answers to every part of a
// structured question. Shared by the browser and server.
//
// Each photo is cropped to the page and made black and white on the phone (see
// photo-scan.ts), then the portal saves it in its public Blob store (see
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
  { value: "TEXT", label: "Typed", note: "Student answers on paper and takes a photo, or types" },
  { value: "PHOTO", label: "Photo of working", note: "Student photographs their working on paper" },
  { value: "BOTH", label: "Typed + photo", note: "Final answer typed, working as a photo" },
];

export function parseAnswerMode(value: unknown): AnswerMode {
  return value === "PHOTO" || value === "BOTH" ? value : "TEXT";
}

export const needsPhoto = (mode: AnswerMode) => mode !== "TEXT";
export const needsText = (mode: AnswerMode) => mode !== "PHOTO";

/**
 * What a written answer is made of, or null while something is missing. A
 * TEXT question takes either: typed words, or the student's paper. When both
 * are there the typed answer is the one that counts, so a photo taken for the
 * other parts isn't sent with a part that was typed.
 */
export function answerWith(mode: AnswerMode, text: string, paper: boolean): { text: boolean; photo: boolean } | null {
  const typed = text.trim().length > 0;
  if (mode === "PHOTO") return paper ? { text: false, photo: true } : null;
  if (mode === "BOTH") return typed && paper ? { text: true, photo: true } : null;
  return typed ? { text: true, photo: false } : paper ? { text: false, photo: true } : null;
}

/** What a photo file really is, by its first bytes; null for anything but a PNG or JPEG. */
export function answerPhotoType(bytes: Uint8Array): "png" | "jpg" | null {
  const starts = (...first: number[]) => first.every((b, i) => bytes[i] === b);
  if (starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "png";
  return starts(0xff, 0xd8, 0xff) ? "jpg" : null;
}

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
