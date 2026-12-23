"use server";

import { del, get } from "@vercel/blob";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSetAccess } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { extractFromDocx, extractFromPdf, type ExtractedQuestion } from "@/lib/examImport";
import { importKind, isImportBlobUrl, MAX_IMPORT_BYTES } from "@/lib/exam-import-files";
import { papersBlobToken } from "@/lib/papers.server";
import type { FormState } from "./auth";
import { logActivity } from "@/lib/activity.server";

/**
 * Reads an uploaded exam paper out of the private store and deletes it there:
 * it is only needed this once. Null if it cannot be read.
 */
async function takeUpload(url: string): Promise<Buffer | null> {
  const token = papersBlobToken();
  try {
    // A file can take a moment to be readable after the browser has sent it.
    for (const wait of [0, 800, 2000]) {
      if (wait) await new Promise((resolve) => setTimeout(resolve, wait));
      try {
        const blob = await get(url, { access: "private", token });
        if (blob?.statusCode !== 200) continue;
        return Buffer.from(await new Response(blob.stream).arrayBuffer());
      } catch (error) {
        console.error("Exam import: could not read the uploaded file", error);
      }
    }
    return null;
  } finally {
    await del(url, { token }).catch((error) => console.error("Exam import: file not deleted", error));
  }
}

export async function importQuestionsFromFile(
  setId: string,
  _prevState: FormState,
  formData: FormData
): Promise<FormState> {
  const { session, set } = await requireSetAccess(setId);
  if (!set) return { error: "Question set not found." };

  // The browser has already put the file in the private store; only its
  // address and name come with the form.
  const url = formData.get("fileUrl");
  const fileName = String(formData.get("fileName") ?? "").trim().slice(0, 200);
  const kind = importKind(fileName);
  if (typeof url !== "string" || !isImportBlobUrl(url, setId) || !kind) {
    return { error: "Choose a PDF or Word (.docx) file." };
  }

  const defaultMarksRaw = Number(formData.get("defaultMarks"));
  const defaultMarks =
    Number.isFinite(defaultMarksRaw) && defaultMarksRaw > 0 ? Math.round(defaultMarksRaw) : 1;

  const buffer = await takeUpload(url);
  if (!buffer) return { error: "The upload didn't go through. Try again." };
  if (buffer.length > MAX_IMPORT_BYTES) return { error: "That file is too large (max 30MB)." };

  let extracted: ExtractedQuestion[];
  try {
    extracted =
      kind === "pdf"
        ? await extractFromPdf(buffer, defaultMarks)
        : await extractFromDocx(buffer, defaultMarks);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not process that file." };
  }

  if (extracted.length === 0) {
    return { error: "No multiple-choice questions could be found in that file." };
  }

  await prisma.$transaction(
    extracted.map((q) =>
      prisma.question.create({
        data: {
          body: q.body,
          points: q.marks,
          explanation: q.explanation,
          type: "MULTIPLE_CHOICE",
          isActive: false,
          questionSetId: setId,
          createdById: session.user.id,
          choices: {
            create: q.options.map((text, i) => ({
              text,
              isCorrect: q.correctIndex !== null ? i === q.correctIndex : i === 0,
              order: i,
            })),
          },
        },
      })
    )
  );

  await logActivity(
    session,
    "set.import",
    `Imported ${extracted.length} questions from "${fileName}" into set "${set.title}"`,
    setId
  );
  revalidatePath(`/admin/sets/${setId}`);
  redirect(`/admin/sets/${setId}?imported=${extracted.length}`);
}
