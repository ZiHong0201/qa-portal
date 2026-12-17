"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { del, head } from "@vercel/blob";
import { prisma } from "@/lib/prisma";
import { requireStaff, requireSubjectAccess } from "@/lib/permissions";
import { isPaperBlobUrl, MAX_PDF_BYTES } from "@/lib/papers";
import { papersBlobToken } from "@/lib/papers.server";
import type { FormState } from "./auth";
import { logActivity } from "@/lib/activity.server";

const THIS_YEAR = new Date().getFullYear();

const paperSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200),
  grades: z.array(z.string().trim().min(1)).min(1, "Select at least one form."),
  subject: z.string().trim().min(1, "Select a subject."),
  year: z.coerce
    .number()
    .int("Enter the year as a number, e.g. 2024.")
    .min(1990, "Enter a year from 1990 on.")
    .max(THIS_YEAR + 1, `Enter a year up to ${THIS_YEAR + 1}.`),
  source: z.string().trim().min(1, "Say where the paper is from, e.g. SPM.").max(100),
  paper: z.string().trim().max(50).optional(),
  notes: z.string().trim().max(1000).optional(),
});

function parse(formData: FormData) {
  return paperSchema.safeParse({
    title: formData.get("title"),
    grades: formData.getAll("grades"),
    subject: formData.get("subject"),
    year: formData.get("year"),
    source: formData.get("source"),
    paper: formData.get("paper") || undefined,
    notes: formData.get("notes") || undefined,
  });
}

async function validateGradesAndSubject(grades: string[], subject: string): Promise<string | null> {
  const [gradeCount, subjectExists] = await Promise.all([
    prisma.grade.count({ where: { name: { in: grades } } }),
    prisma.subject.findUnique({ where: { name: subject } }),
  ]);
  if (gradeCount !== grades.length) return "Select valid forms.";
  if (!subjectExists) return "Select a valid subject.";
  return null;
}

type UploadedFile = { url: string; name: string; size: number };

/**
 * A file the browser says it uploaded, checked before it is saved: it has to
 * be one of our paper blobs, it has to exist, and it has to be a PDF within
 * the size limit. Null when the form sent none; a string is the error.
 */
async function readUploaded(
  formData: FormData,
  prefix: "file" | "answers",
  label: string
): Promise<UploadedFile | null | string> {
  return checkUploaded(formData.get(`${prefix}Url`), formData.get(`${prefix}Name`), label);
}

async function checkUploaded(
  url: unknown,
  name: unknown,
  label: string
): Promise<UploadedFile | null | string> {
  if (typeof url !== "string" || url === "") return null;
  if (!isPaperBlobUrl(url)) {
    let where = "an unexpected address";
    try {
      where = new URL(url).hostname;
    } catch {}
    console.error(`Past paper ${label}: refused an upload stored at ${where}`);
    return `The ${label} upload didn't go through (it was stored at ${where}). Choose the file again.`;
  }

  // A file can take a moment to be readable after the browser finishes
  // sending it, so a failed check is tried again before giving up.
  let lastError: unknown;
  for (const wait of [0, 800, 2000]) {
    if (wait) await new Promise((resolve) => setTimeout(resolve, wait));
    try {
      const blob = await head(url, { token: papersBlobToken() });
      if (blob.contentType !== "application/pdf") return `The ${label} must be a PDF.`;
      if (blob.size > MAX_PDF_BYTES) return `The ${label} is too big.`;
      const fileName = typeof name === "string" && name.trim() ? name.trim().slice(0, 200) : "paper.pdf";
      return { url, name: fileName, size: blob.size };
    } catch (error) {
      lastError = error;
    }
  }

  // Staff are the only ones who see this, so it carries the real reason:
  // without it a failed upload cannot be told apart from a missing setting.
  console.error(`Past paper ${label}: could not read back ${new URL(url).pathname}`, lastError);
  const reason =
    lastError instanceof Error
      ? lastError.message.replace(/^Vercel Blob: /, "").slice(0, 200)
      : "unknown error";
  return `The ${label} upload didn't go through (${reason}). Choose the file again.`;
}

/** Removes stored files, quietly: a file already gone is not a failure. */
async function deleteFiles(...urls: (string | null | undefined)[]) {
  const real = urls.filter((u): u is string => !!u);
  if (real.length > 0) await del(real, { token: papersBlobToken() }).catch(() => {});
}

function revalidateLibrary() {
  revalidatePath("/admin/papers");
  revalidatePath("/dashboard/papers");
}

export async function createPaper(_prev: FormState, formData: FormData): Promise<FormState> {
  const session = await requireStaff();

  const parsed = parse(formData);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const invalid = await validateGradesAndSubject(parsed.data.grades, parsed.data.subject);
  if (invalid) return { error: invalid };
  await requireSubjectAccess(parsed.data.subject);

  const file = await readUploaded(formData, "file", "paper");
  if (typeof file === "string") return { error: file };
  if (!file) return { error: "Choose the paper's PDF." };
  const answers = await readUploaded(formData, "answers", "answer scheme");
  if (typeof answers === "string") return { error: answers };

  const created = await prisma.pastPaper.create({
    data: {
      title: parsed.data.title,
      subject: parsed.data.subject,
      year: parsed.data.year,
      source: parsed.data.source,
      paper: parsed.data.paper || null,
      notes: parsed.data.notes || null,
      fileUrl: file.url,
      fileName: file.name,
      fileSize: file.size,
      answersUrl: answers?.url ?? null,
      answersName: answers?.name ?? null,
      answersSize: answers?.size ?? null,
      createdById: session.user.id,
      grades: { create: parsed.data.grades.map((grade) => ({ grade })) },
    },
  });

  await logActivity(
    session,
    "paper.create",
    `Added past paper "${created.title}" (${created.subject} ${created.year})`,
    created.id
  );
  revalidateLibrary();
  redirect(`/admin/papers?subject=${encodeURIComponent(parsed.data.subject)}`);
}

/** The paper, if this person may change it: staff, in one of their subjects. */
async function requirePaperAccess(paperId: string) {
  const session = await requireStaff();
  const paper = await prisma.pastPaper.findUnique({ where: { id: paperId } });
  if (paper) await requireSubjectAccess(paper.subject);
  return { session, paper };
}

export async function updatePaper(
  paperId: string,
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const { session, paper } = await requirePaperAccess(paperId);
  if (!paper) return { error: "Paper not found." };

  const parsed = parse(formData);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const invalid = await validateGradesAndSubject(parsed.data.grades, parsed.data.subject);
  if (invalid) return { error: invalid };
  // The subject it is moving to - its current one was checked above.
  await requireSubjectAccess(parsed.data.subject);

  // A new file replaces the old one; none sent keeps what is there.
  const file = await readUploaded(formData, "file", "paper");
  if (typeof file === "string") return { error: file };
  const answers = await readUploaded(formData, "answers", "answer scheme");
  if (typeof answers === "string") return { error: answers };
  const removeAnswers = !answers && formData.get("removeAnswers") === "on";

  await prisma.$transaction([
    prisma.pastPaper.update({
      where: { id: paperId },
      data: {
        title: parsed.data.title,
        subject: parsed.data.subject,
        year: parsed.data.year,
        source: parsed.data.source,
        paper: parsed.data.paper || null,
        notes: parsed.data.notes || null,
        ...(file ? { fileUrl: file.url, fileName: file.name, fileSize: file.size } : {}),
        ...(answers
          ? { answersUrl: answers.url, answersName: answers.name, answersSize: answers.size }
          : {}),
        // Without an answer scheme there is nothing to release.
        ...(removeAnswers
          ? { answersUrl: null, answersName: null, answersSize: null, answersReleased: false }
          : {}),
      },
    }),
    prisma.pastPaperGrade.deleteMany({ where: { pastPaperId: paperId } }),
    prisma.pastPaperGrade.createMany({
      data: parsed.data.grades.map((grade) => ({ pastPaperId: paperId, grade })),
    }),
  ]);

  // Only once the record points at the new files are the old ones removed.
  await deleteFiles(
    file ? paper.fileUrl : null,
    answers || removeAnswers ? paper.answersUrl : null
  );

  await logActivity(
    session,
    "paper.update",
    `Edited past paper "${parsed.data.title}" (${parsed.data.subject} ${parsed.data.year})`,
    paperId
  );
  revalidateLibrary();
  redirect(`/admin/papers?subject=${encodeURIComponent(parsed.data.subject)}`);
}

/** Shows a paper to its students, or takes it back. */
export async function setPaperReleased(paperId: string, released: boolean) {
  const { session, paper } = await requirePaperAccess(paperId);
  if (!paper) return;
  await prisma.pastPaper.update({ where: { id: paperId }, data: { released } });
  await logActivity(
    session,
    released ? "paper.release" : "paper.unrelease",
    `${released ? "Released" : "Unreleased"} past paper "${paper.title}" (${paper.subject} ${paper.year})`,
    paperId
  );
  revalidateLibrary();
}

/** Shows a paper's answer scheme to its students, or takes it back. */
export async function setAnswersReleased(paperId: string, answersReleased: boolean) {
  const { session, paper } = await requirePaperAccess(paperId);
  if (!paper || !paper.answersUrl) return;
  await prisma.pastPaper.update({ where: { id: paperId }, data: { answersReleased } });
  await logActivity(
    session,
    answersReleased ? "paper.release" : "paper.unrelease",
    `${answersReleased ? "Released" : "Unreleased"} the answer scheme of past paper "${paper.title}" (${paper.subject} ${paper.year})`,
    paperId
  );
  revalidateLibrary();
}

/** Deletes the paper and both of its files for good. */
export async function deletePaper(paperId: string) {
  const { session, paper } = await requirePaperAccess(paperId);
  if (!paper) return;
  await prisma.pastPaper.delete({ where: { id: paperId } });
  await deleteFiles(paper.fileUrl, paper.answersUrl);
  await logActivity(
    session,
    "paper.delete",
    `Deleted past paper "${paper.title}" (${paper.subject} ${paper.year})`,
    paperId
  );
  revalidateLibrary();
}

// ---------------------------------------------------------------------------
// Bulk upload: one paper at a time from the review table, so a failure costs
// one row rather than the batch, and progress shows row by row.
// ---------------------------------------------------------------------------

export type BulkPaperInput = {
  title: string;
  grades: string[];
  subject: string;
  year: number;
  source: string;
  paper: string | null;
  fileUrl: string;
  fileName: string;
  answersUrl: string | null;
  answersName: string | null;
  /** Release the paper to students straight away. Answers always start hidden. */
  release: boolean;
};

export async function addPaperFromBulk(input: BulkPaperInput): Promise<{ error?: string }> {
  const session = await requireStaff();

  // Files this row uploaded must not be left behind unless they end up on a
  // saved paper. The addresses come from the browser, so only our own paper
  // blobs are touched, and never one a saved paper already uses.
  const discard = async () => {
    const urls = [input.fileUrl, input.answersUrl].filter(
      (u): u is string => typeof u === "string" && isPaperBlobUrl(u)
    );
    if (urls.length === 0) return;
    const inUse = await prisma.pastPaper.findMany({
      where: { OR: [{ fileUrl: { in: urls } }, { answersUrl: { in: urls } }] },
      select: { fileUrl: true, answersUrl: true },
    });
    const used = new Set(inUse.flatMap((p) => [p.fileUrl, p.answersUrl]));
    await deleteFiles(...urls.filter((u) => !used.has(u)));
  };

  const parsed = paperSchema.safeParse({
    title: input.title,
    grades: input.grades,
    subject: input.subject,
    year: input.year,
    source: input.source,
    paper: input.paper || undefined,
  });
  if (!parsed.success) {
    await discard();
    return { error: parsed.error.issues[0].message };
  }
  const invalid = await validateGradesAndSubject(parsed.data.grades, parsed.data.subject);
  if (invalid) {
    await discard();
    return { error: invalid };
  }
  await requireSubjectAccess(parsed.data.subject);

  // Running the same folder twice must not add every paper twice.
  const duplicate = await prisma.pastPaper.findFirst({
    where: { title: parsed.data.title, subject: parsed.data.subject, year: parsed.data.year },
    select: { id: true },
  });
  if (duplicate) {
    await discard();
    return { error: "Already in the library, so skipped." };
  }

  const file = await checkUploaded(input.fileUrl, input.fileName, "paper");
  if (typeof file === "string" || !file) {
    await discard();
    return { error: typeof file === "string" ? file : "The paper PDF is missing." };
  }
  const answers = await checkUploaded(input.answersUrl, input.answersName, "answer scheme");
  if (typeof answers === "string") {
    await discard();
    return { error: answers };
  }

  const created = await prisma.pastPaper.create({
    data: {
      title: parsed.data.title,
      subject: parsed.data.subject,
      year: parsed.data.year,
      source: parsed.data.source,
      paper: parsed.data.paper || null,
      released: input.release,
      fileUrl: file.url,
      fileName: file.name,
      fileSize: file.size,
      answersUrl: answers?.url ?? null,
      answersName: answers?.name ?? null,
      answersSize: answers?.size ?? null,
      createdById: session.user.id,
      grades: { create: parsed.data.grades.map((grade) => ({ grade })) },
    },
  });
  await logActivity(
    session,
    "paper.create",
    `Added past paper "${created.title}" (${created.subject} ${created.year}) by bulk upload${input.release ? ", released" : ""}`,
    created.id
  );
  return {};
}

/** Refreshes the library pages once a bulk upload has finished. */
export async function finishBulkUpload() {
  await requireStaff();
  revalidateLibrary();
}
