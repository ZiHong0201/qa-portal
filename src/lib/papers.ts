// Pure past-paper rules: limits, labels, file checks. No Prisma, so the upload
// form in the browser can share them. Queries live in papers.server.ts.

// Scanned exam papers run large; this leaves room for a long, image-heavy one
// while keeping a mistaken video upload out.
export const MAX_PDF_BYTES = 50 * 1024 * 1024;

// Every paper and answer scheme is stored under this folder in Blob, so the
// upload token can be limited to it and a stored URL can be checked against it.
export const PAPER_BLOB_FOLDER = "papers";

// Offered as suggestions for "Source"; anything else typed is kept as typed.
export const SOURCE_SUGGESTIONS = [
  "SPM",
  "Trial exam",
  "School final-year exam",
  "School mid-year exam",
  "Monthly test",
];

/** Which of a paper's two files a link opens. */
export const PAPER_FILES = ["paper", "answers"] as const;
export type PaperFile = (typeof PAPER_FILES)[number];

export function isPaperFile(value: unknown): value is PaperFile {
  return typeof value === "string" && (PAPER_FILES as readonly string[]).includes(value);
}

/** Where a file is opened from: the portal, never the Blob URL itself. */
export function paperFileHref(paperId: string, file: PaperFile): string {
  return `/api/papers/${paperId}/${file}`;
}

/**
 * Whether a URL is one of our uploaded papers: an https Vercel Blob address
 * inside the papers folder. Checked before a URL from the browser is saved,
 * so a form cannot point a paper at some other file or site.
 */
export function isPaperBlobUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return (
      u.protocol === "https:" &&
      u.hostname.endsWith(".blob.vercel-storage.com") &&
      u.pathname.startsWith(`/${PAPER_BLOB_FOLDER}/`)
    );
  } catch {
    return false;
  }
}

/** "2.4 MB" - for showing a file's size next to its link. */
export function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** "SPM · Kertas 2" - the line under a paper's title. */
export function paperByline(p: { source: string; paper: string | null }): string {
  return p.paper ? `${p.source} · ${p.paper}` : p.source;
}

/** Newest year first, then by title, as every list of papers is shown. */
export function byYearThenTitle<T extends { year: number; title: string }>(a: T, b: T): number {
  return b.year - a.year || a.title.localeCompare(b.title);
}
