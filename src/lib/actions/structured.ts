"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSetAccess } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { saveDiagram, deleteDiagram } from "@/lib/uploads";
import type { FormState } from "./auth";
import { parseAnswerMode, type AnswerMode } from "@/lib/answer-photos";
import { logActivity } from "@/lib/activity.server";

/**
 * Structured questions (SPM Section A style): an intro and a diagram shared by
 * several parts, (a), (b)(i) and so on.
 *
 * Each part is an ordinary FREE_RESPONSE Question with stemId set, so
 * answering, marking under /admin/review, scores and points all work exactly
 * as they do for a single subjective question. The stem only holds what the
 * parts share.
 *
 * Questions in a set are listed by createdAt, so the parts are given
 * createdAt values one millisecond apart: that keeps them together and in
 * order without a separate ordering column.
 */

const MAX_PARTS = 12;

const partSchema = z.object({
  id: z.string().optional(),
  label: z.string().trim().max(20, "A part label can be at most 20 characters"),
  body: z.string().trim().min(1, "Every part needs its question text").max(5000),
  points: z.coerce.number().int().min(1, "Every part needs at least 1 mark").max(1000),
  explanation: z.string().trim().max(2000).optional(),
});

type Part = z.infer<typeof partSchema> & { answerMode: AnswerMode };

function parseForm(formData: FormData): { body: string; parts: Part[] } | { error: string } {
  const body = String(formData.get("stemBody") ?? "").trim();
  if (body.length > 5000) return { error: "The intro is too long (max 5000 characters)." };

  const ids = formData.getAll("partId").map(String);
  const labels = formData.getAll("partLabel").map(String);
  const bodies = formData.getAll("partBody").map(String);
  const points = formData.getAll("partPoints").map(String);
  const schemes = formData.getAll("partScheme").map(String);
  const modes = formData.getAll("partAnswerMode");

  if (bodies.length === 0) return { error: "Add at least one part." };
  if (bodies.length > MAX_PARTS) return { error: `A structured question can have at most ${MAX_PARTS} parts.` };

  const parts: Part[] = [];
  for (let i = 0; i < bodies.length; i++) {
    const parsed = partSchema.safeParse({
      id: ids[i] || undefined,
      label: labels[i] ?? "",
      body: bodies[i],
      points: points[i],
      explanation: schemes[i] || undefined,
    });
    if (!parsed.success) return { error: `Part ${i + 1}: ${parsed.error.issues[0].message}` };
    parts.push({ ...parsed.data, answerMode: parseAnswerMode(modes[i]) });
  }
  return { body, parts };
}

async function parseDiagram(formData: FormData): Promise<{ url?: string; error?: string }> {
  const file = formData.get("diagram");
  if (!(file instanceof File) || file.size === 0) return {};
  try {
    return { url: await saveDiagram(file) };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not save diagram." };
  }
}

export async function createStructuredQuestion(
  setId: string,
  _prevState: FormState,
  formData: FormData
): Promise<FormState> {
  const { session, set } = await requireSetAccess(setId);
  if (!set) return { error: "Question set not found." };

  const form = parseForm(formData);
  if ("error" in form) return { error: form.error };

  const diagram = await parseDiagram(formData);
  if (diagram.error) return { error: diagram.error };

  const start = Date.now();
  const stem = await prisma.questionStem.create({
    data: {
      body: form.body,
      diagramUrl: diagram.url ?? null,
      questionSet: { connect: { id: setId } },
      createdAt: new Date(start),
      parts: {
        create: form.parts.map((p, i) => ({
          type: "FREE_RESPONSE" as const,
          answerMode: p.answerMode,
          partLabel: p.label || null,
          body: p.body,
          points: p.points,
          explanation: p.explanation || null,
          createdAt: new Date(start + i + 1),
          questionSet: { connect: { id: setId } },
          createdBy: { connect: { id: session.user.id } },
        })),
      },
    },
  });

  await logActivity(
    session,
    "question.create",
    `Added a structured question (${form.parts.length} parts) to set "${set.title}"`,
    stem.id
  );
  revalidatePath(`/admin/sets/${setId}`);
  redirect(`/admin/sets/${setId}`);
}

async function requireStemAccess(stemId: string) {
  const stem = await prisma.questionStem.findUnique({
    where: { id: stemId },
    include: {
      parts: {
        orderBy: { createdAt: "asc" },
        include: { _count: { select: { submissions: true } } },
      },
    },
  });
  if (!stem) return { stem: null, session: null, set: null };
  const { session, set } = await requireSetAccess(stem.questionSetId);
  if (!set) return { stem: null, session: null, set: null };
  return { stem, session, set };
}

export async function updateStructuredQuestion(
  stemId: string,
  _prevState: FormState,
  formData: FormData
): Promise<FormState> {
  const { stem, session, set } = await requireStemAccess(stemId);
  if (!stem || !session || !set) return { error: "Question not found." };

  const form = parseForm(formData);
  if ("error" in form) return { error: form.error };

  const existingIds = new Set(stem.parts.map((p) => p.id));
  if (form.parts.some((p) => p.id && !existingIds.has(p.id))) {
    return { error: "This question changed while you were editing it. Reload the page and try again." };
  }

  // A part students have answered can't go: its answers and marks hang off it.
  const keptIds = new Set(form.parts.map((p) => p.id).filter(Boolean));
  const removed = stem.parts.filter((p) => !keptIds.has(p.id));
  const answeredRemoved = removed.find((p) => p._count.submissions > 0);
  if (answeredRemoved) {
    return {
      error: `Part ${answeredRemoved.partLabel ?? ""} has been answered by students, so it can't be removed. Deactivate it from the set page instead.`,
    };
  }

  const diagram = await parseDiagram(formData);
  if (diagram.error) return { error: diagram.error };

  // New parts go after the ones already here. Existing parts keep their
  // createdAt, so a part's place only changes if it is removed and re-added.
  let next = Math.max(stem.createdAt.getTime(), ...stem.parts.map((p) => p.createdAt.getTime())) + 1;

  await prisma.$transaction(
    [
      prisma.question.deleteMany({ where: { id: { in: removed.map((p) => p.id) } } }),
      ...form.parts.map((p) =>
        p.id
          ? prisma.question.update({
              where: { id: p.id },
              data: {
                partLabel: p.label || null,
                answerMode: p.answerMode,
                body: p.body,
                points: p.points,
                explanation: p.explanation || null,
              },
            })
          : prisma.question.create({
              data: {
                type: "FREE_RESPONSE",
                answerMode: p.answerMode,
                partLabel: p.label || null,
                body: p.body,
                points: p.points,
                explanation: p.explanation || null,
                createdAt: new Date(next++),
                stemId,
                questionSetId: stem.questionSetId,
                createdById: session.user.id,
              },
            })
      ),
      prisma.questionStem.update({
        where: { id: stemId },
        data: { body: form.body, diagramUrl: diagram.url ?? stem.diagramUrl },
      }),
    ],
    { timeout: 20000 }
  );

  if (diagram.url) await deleteDiagram(stem.diagramUrl);

  await logActivity(session, "question.update", `Edited a structured question in set "${set.title}"`, stemId);
  revalidatePath(`/admin/sets/${stem.questionSetId}`);
  redirect(`/admin/sets/${stem.questionSetId}`);
}

export async function deleteStructuredQuestion(stemId: string) {
  const { stem, session, set } = await requireStemAccess(stemId);
  if (!stem || !session || !set) return;

  if (stem.parts.some((p) => p._count.submissions > 0)) {
    throw new Error(
      "Students have already answered parts of this question, so it can't be deleted. Deactivate its parts instead."
    );
  }

  // Deleting the stem deletes its parts with it (onDelete: Cascade).
  await prisma.questionStem.delete({ where: { id: stemId } });
  await deleteDiagram(stem.diagramUrl);
  await logActivity(
    session,
    "question.delete",
    `Deleted a structured question (${stem.parts.length} parts) from set "${set.title}"`,
    stem.questionSetId
  );
  revalidatePath(`/admin/sets/${stem.questionSetId}`);
}
