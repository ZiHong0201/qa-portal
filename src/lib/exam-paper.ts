// The SPM-style exam paper a question set belongs to. Set lists group by it:
// Paper 1 (objective, MCQ) first, then Paper 2 (subjective) by Bahagian.

import type { UiLang } from "@/lib/i18n";

export type ExamPaper = "P1" | "P2A" | "P2B" | "P2C";

export const EXAM_PAPERS: ExamPaper[] = ["P1", "P2A", "P2B", "P2C"];

export function parseExamPaper(value: unknown): ExamPaper | null {
  return EXAM_PAPERS.includes(value as ExamPaper) ? (value as ExamPaper) : null;
}

/** Bahagian names are kept as printed on the paper, in every language. */
const LABELS: Record<UiLang, { paper1: string; paper2: string; section: (s: string) => string }> = {
  en: { paper1: "Paper 1 (MCQ)", paper2: "Paper 2 (Subjective)", section: (s) => `Bahagian ${s}` },
  zh: { paper1: "试卷一（选择题）", paper2: "试卷二（主观题）", section: (s) => `Bahagian ${s}` },
};

/** The heading a paper's group of sets sits under ("Paper 1 (MCQ)"), and its section, if any. */
export function paperHeading(paper: ExamPaper, lang: UiLang): { paper: string; section: string | null } {
  const l = LABELS[lang] ?? LABELS.en;
  if (paper === "P1") return { paper: l.paper1, section: null };
  return { paper: l.paper2, section: l.section(paper.slice(2)) };
}

/** One line, e.g. "Paper 2 (Subjective) · Bahagian A", for badges and the teacher's pages. */
export function paperLabel(paper: ExamPaper, lang: UiLang = "en"): string {
  const h = paperHeading(paper, lang);
  return h.section ? `${h.paper} · ${h.section}` : h.paper;
}

/** Paper 1 or Paper 2, whatever its Bahagian; "none" for a set not marked as either. */
export type PaperGroup = "1" | "2" | "none";
export const PAPER_GROUPS: PaperGroup[] = ["1", "2", "none"];

export function paperGroup(value: unknown): PaperGroup {
  const paper = parseExamPaper(value);
  return paper === null ? "none" : paper === "P1" ? "1" : "2";
}
