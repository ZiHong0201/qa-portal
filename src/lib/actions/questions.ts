"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireQuestionAccess, requireSetAccess } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { saveDiagram, deleteDiagram } from "@/lib/uploads";
import type { FormState } from "./auth";
import { parseAnswerMode } from "@/lib/answer-photos";
import { logActivity } from "@/lib/activity.server";

/** The title of a question's set, for the activity log. */
async function setTitle(setId: string): Promise<string> {
  const set = await prisma.questionSet.findUnique({ where: { id: setId }, select: { title: true } });
  return set?.title ?? "Unknown set";
}

const questionSchema = z.object({
  body: z.string().trim().min(1, "Question text is required").max(5000),
  points: z.coerce.number().int().min(1, "Marks must be at least 1").max(1000),
  explanation: z.string().trim().max(2000).optional(),
});

function parseChoices(formData: FormData) {
  const texts = formData.getAll("choiceText") as string[];
  const correctIndex = formData.get("correctChoice");
  return texts
    .map((text, i) => ({ text: text.trim(), isCorrect: String(i) === correctIndex }))
    .filter((c) => c.text.length > 0);
}

/**
 * The question's type, and for a multiple-choice question its options. A
 * subjective (FREE_RESPONSE) question has no options: the student writes an
 * answer and a teacher marks it under /admin/review.
 */
function parseTypeAndChoices(formData: FormData):
  | { type: "MULTIPLE_CHOICE" | "FREE_RESPONSE"; choices: ReturnType<typeof parseChoices> }
  | { error: string } {
  if (formData.get("type") === "FREE_RESPONSE") return { type: "FREE_RESPONSE", choices: [] };

  const choices = parseChoices(formData);
  if (choices.length < 2) {
    return { error: "Questions need at least 2 options." };
  }
  if (!choices.some((c) => c.isCorrect)) {
    return { error: "Select which option is correct." };
  }
  return { type: "MULTIPLE_CHOICE", choices };
}

async function parseDiagram(formData: FormData): Promise<{ url?: string; error?: string }> {
  const file = formData.get("diagram");
  if (!(file instanceof File) || file.size === 0) return {};

  try {
    const url = await saveDiagram(file);
    return { url };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not save diagram." };
  }
}

export async function createQuestion(
  setId: string,
  _prevState: FormState,
  formData: FormData
): Promise<FormState> {
  const { session, set } = await requireSetAccess(setId);
  if (!set) return { error: "Question set not found." };

  const parsed = questionSchema.safeParse({
    body: formData.get("body"),
    points: formData.get("points"),
    explanation: formData.get("explanation") || undefined,
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }
  const { body, points, explanation } = parsed.data;

  const kind = parseTypeAndChoices(formData);
  if ("error" in kind) return { error: kind.error };
  const { type, choices } = kind;

  const diagram = await parseDiagram(formData);
  if (diagram.error) return { error: diagram.error };

  const question = await prisma.question.create({
    data: {
      body,
      points,
      explanation: explanation || null,
      type,
      answerMode: type === "FREE_RESPONSE" ? parseAnswerMode(formData.get("answerMode")) : "TEXT",
      diagramUrl: diagram.url,
      questionSetId: setId,
      createdById: session.user.id,
      choices: {
        create: choices.map((c, i) => ({ text: c.text, isCorrect: c.isCorrect, order: i })),
      },
    },
  });

  await logActivity(session, "question.create", `Added a question to set "${set.title}"`, question.id);
  revalidatePath(`/admin/sets/${setId}`);
  redirect(`/admin/sets/${setId}`);
}

export async function updateQuestion(
  questionId: string,
  _prevState: FormState,
  formData: FormData
): Promise<FormState> {
  const { session, question: existing } = await requireQuestionAccess(questionId);
  if (!existing) return { error: "Question not found." };

  const parsed = questionSchema.safeParse({
    body: formData.get("body"),
    points: formData.get("points"),
    explanation: formData.get("explanation") || undefined,
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }
  const { body, points, explanation } = parsed.data;

  const kind = parseTypeAndChoices(formData);
  if ("error" in kind) return { error: kind.error };
  const { type, choices } = kind;
  // Answers already given were marked as the old type: a written answer has
  // no option to be right or wrong against, and the other way round.
  if (type !== existing.type) {
    const answered = await prisma.submission.count({ where: { questionId } });
    if (answered > 0) {
      return { error: "Students have already answered this question, so its type can't change." };
    }
  }

  const diagram = await parseDiagram(formData);
  if (diagram.error) return { error: diagram.error };

  if (diagram.url) {
    await deleteDiagram(existing.diagramUrl);
  }

  await prisma.$transaction(
    [
      prisma.choice.deleteMany({ where: { questionId } }),
      prisma.question.update({
        where: { id: questionId },
        data: {
          body,
          points,
          explanation: explanation || null,
          type,
          // Answers already given keep whatever they were sent with.
          answerMode: type === "FREE_RESPONSE" ? parseAnswerMode(formData.get("answerMode")) : "TEXT",
          diagramUrl: diagram.url ?? existing.diagramUrl,
          choices: {
            create: choices.map((c, i) => ({ text: c.text, isCorrect: c.isCorrect, order: i })),
          },
        },
      }),
    ],
    // Each query in this transaction is its own round trip to Turso, and
    // deleting/recreating up to MAX_CHOICES choices can add up to more than
    // Prisma's 5s default interactive-transaction timeout.
    { timeout: 20000 }
  );

  await logActivity(
    session,
    "question.update",
    `Edited a question in set "${await setTitle(existing.questionSetId)}"`,
    questionId
  );
  revalidatePath(`/admin/sets/${existing.questionSetId}`);
  redirect(`/admin/sets/${existing.questionSetId}`);
}

export async function deleteQuestion(questionId: string) {
  const { session, question } = await requireQuestionAccess(questionId);
  if (!question) return;

  const count = await prisma.submission.count({ where: { questionId } });
  if (count > 0) {
    throw new Error(
      "This question already has student submissions and cannot be deleted. Deactivate it instead."
    );
  }

  await prisma.question.delete({ where: { id: questionId } });
  await deleteDiagram(question.diagramUrl);
  // The last part of a structured question takes its shared intro and
  // diagram with it, rather than leaving a stem with nothing under it.
  if (question.stemId) {
    const left = await prisma.question.count({ where: { stemId: question.stemId } });
    if (left === 0) {
      const stem = await prisma.questionStem.delete({ where: { id: question.stemId } });
      await deleteDiagram(stem.diagramUrl);
    }
  }
  await logActivity(
    session,
    "question.delete",
    `Deleted a question from set "${await setTitle(question.questionSetId)}"`,
    question.questionSetId
  );
  revalidatePath(`/admin/sets/${question.questionSetId}`);
}

export async function toggleQuestionActive(questionId: string, isActive: boolean) {
  const { session, question } = await requireQuestionAccess(questionId);
  if (!question) return;
  await prisma.question.update({
    where: { id: questionId },
    data: { isActive },
  });
  await logActivity(
    session,
    isActive ? "question.activate" : "question.deactivate",
    `${isActive ? "Activated" : "Deactivated"} a question in set "${await setTitle(question.questionSetId)}"`,
    questionId
  );
  revalidatePath(`/admin/sets/${question.questionSetId}`);
}

// Unlike updateQuestion, this doesn't touch grading (body/points/choices), so
// it stays editable even after a question has submissions - explanations are
// usually added *because* students got something wrong.
export async function updateQuestionExplanation(questionId: string, formData: FormData) {
  const { session, question } = await requireQuestionAccess(questionId);
  if (!question) return;

  const explanation = (formData.get("explanation") as string | null)?.trim() || null;
  if (explanation && explanation.length > 2000) {
    throw new Error("Explanation is too long (max 2000 characters).");
  }

  await prisma.question.update({
    where: { id: questionId },
    data: { explanation },
  });
  await logActivity(
    session,
    "question.update",
    `Edited a question's explanation in set "${await setTitle(question.questionSetId)}"`,
    questionId
  );
  revalidatePath(`/admin/sets/${question.questionSetId}`);
}
