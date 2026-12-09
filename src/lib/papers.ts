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

// ---------------------------------------------------------------------------
// Bulk upload: reading a folder of past papers by their file names.
// ---------------------------------------------------------------------------

/** What a file name says about the paper in it. */
export type ParsedPaperName = {
  /** The name with ".pdf", "- Answers" and the "F5Phy Past Year - " lead-in taken off. */
  title: string;
  isAnswers: boolean;
  year: number | null;
  source: string | null;
  paper: string | null;
};

/**
 * Reads names like "F5Phy Past Year - SPM Trial 2008 Paper 1 (Johor) - Answers.pdf":
 * the year, "Paper 1", and the source - the words before the year, plus
 * whatever is in brackets ("SPM Trial (Johor)"). Anything it cannot read is
 * left null for staff to fill in on the review table.
 */
export function parsePaperFileName(fileName: string): ParsedPaperName {
  let stem = fileName.replace(/\.pdf$/i, "").trim();
  const isAnswers = /\s-\s*(answers?|answer scheme|skema( jawapan)?)$/i.test(stem);
  if (isAnswers) stem = stem.replace(/\s-\s*(answers?|answer scheme|skema( jawapan)?)$/i, "").trim();
  // "F5Phy Past Year - " and the like: a lead-in shared by every file.
  const lead = stem.match(/^.*?past year\s*-\s*/i);
  if (lead) stem = stem.slice(lead[0].length).trim();

  const m = stem.match(/^(.*?)\s*\b((?:19|20)\d{2})\b\s*(?:(paper|kertas)\s*(\d+))?\s*(?:\(([^)]+)\))?\s*$/i);
  if (!m) return { title: stem, isAnswers, year: null, source: null, paper: null };
  const [, before, year, paperWord, paperNo, place] = m;
  const sourceParts = [before.trim(), place ? `(${place.trim()})` : ""].filter(Boolean);
  return {
    title: stem,
    isAnswers,
    year: Number(year),
    source: sourceParts.length ? sourceParts.join(" ") : null,
    paper: paperNo ? `${/kertas/i.test(paperWord) ? "Kertas" : "Paper"} ${paperNo}` : null,
  };
}

const SUBJECT_HINTS: [RegExp, string][] = [
  [/phy/i, "Physics"],
  [/chem/i, "Chemistry"],
  [/bio/i, "Biology"],
  [/sci|sains/i, "Science"],
  [/math/i, "Mathematics"],
  [/eng/i, "English"],
  [/sej|hist/i, "Sejarah"],
  [/geo/i, "Geography"],
  [/econ/i, "Economy"],
];

/**
 * The form and subject a name like "F5Phy Past Year - ..." points to, for
 * pre-filling the bulk upload's choices. Only offered if they exist in the
 * portal's master data; staff can always change them.
 */
export function guessFormAndSubject(
  fileName: string,
  grades: string[],
  subjects: string[]
): { grade: string | null; subject: string | null } {
  const lead = fileName.match(/^(.*?)past year/i)?.[1] ?? fileName;
  const formNo = lead.match(/\bF(?:orm)?\s*(\d)/i)?.[1];
  const grade = formNo ? (grades.find((g) => g === `Form ${formNo}`) ?? null) : null;
  const hinted = SUBJECT_HINTS.find(([re]) => re.test(lead))?.[1];
  const subject = hinted && subjects.includes(hinted) ? hinted : null;
  return { grade, subject };
}
