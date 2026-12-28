"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { requireSetAccess, requireStaff, requireSubjectAccess } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { parseExamPaper } from "@/lib/exam-paper";
import { setKind, type SetKind } from "@/lib/set-kind";
import { canSwap, inChapterOrder } from "@/lib/set-order";
import { logActivity } from "@/lib/activity.server";
import { pushNewSets } from "@/lib/push.server";
import { localInputToDate } from "@/lib/announcements";
import { formatDue } from "@/lib/deadline";
import type { FormState } from "./auth";


const setSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200),
  description: z.string().trim().max(2000).optional(),
  grades: z.array(z.string().trim().min(1)).min(1, "Select at least one grade."),
  subject: z.string().trim().min(1, "Select a subject."),
  simulationUrl: z
    .string()
    .trim()
    .url("Enter a valid simulation URL.")
    .startsWith("https://", "Simulation URL must start with https://")
    .max(2000)
    .optional(),
});

// Grade/subject are admin-managed master data (see /admin/master-data),
// not a fixed enum, so membership is checked against the DB at write time
// instead of via z.enum.
/**
 * A position above every set already in the subject, so a new set (or one
 * moved in from another subject) shows first, as sets did when they were
 * listed newest first.
 */
async function topPosition(subject: string): Promise<number> {
  const first = await prisma.questionSet.findFirst({
    where: { subject },
    orderBy: { position: "asc" },
    select: { position: true },
  });
  return first ? first.position - 1 : 0;
}

async function validateGradesAndSubject(grades: string[], subject: string): Promise<string | null> {
  const [gradeCount, subjectExists] = await Promise.all([
    prisma.grade.count({ where: { name: { in: grades } } }),
    prisma.subject.findUnique({ where: { name: subject } }),
  ]);
  if (gradeCount !== grades.length) return "Select valid grades.";
  if (!subjectExists) return "Select a valid subject.";
  return null;
}

export async function createQuestionSet(
  _prevState: FormState,
  formData: FormData
): Promise<FormState> {
  const session = await requireStaff();

  const parsed = setSchema.safeParse({
    title: formData.get("title"),
    description: formData.get("description") || undefined,
    grades: formData.getAll("grades"),
    subject: formData.get("subject"),
    simulationUrl: formData.get("simulationUrl") || undefined,
  });
  const bilingual = formData.get("bilingual") === "on";
  const paper = parseExamPaper(formData.get("paper"));
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const validationError = await validateGradesAndSubject(parsed.data.grades, parsed.data.subject);
  if (validationError) return { error: validationError };
  await requireSubjectAccess(parsed.data.subject);

  const set = await prisma.questionSet.create({
    data: {
      title: parsed.data.title,
      description: parsed.data.description || null,
      subject: parsed.data.subject,
      simulationUrl: parsed.data.simulationUrl || null,
      bilingual,
      paper,
      position: await topPosition(parsed.data.subject),
      // Held back until a teacher releases it, so students cannot start on
      // a set that is still being written.
      isReleased: false,
      createdById: session.user.id,
      grades: { create: parsed.data.grades.map((grade) => ({ grade })) },
    },
  });

  await logActivity(session, "set.create", `Created set "${set.title}" (${set.subject})`, set.id);
  revalidatePath("/admin/sets");
  redirect(`/admin/sets/${set.id}`);
}

export async function updateQuestionSet(
  setId: string,
  _prevState: FormState,
  formData: FormData
): Promise<FormState> {
  const { session, set: existing } = await requireSetAccess(setId);
  if (!existing) return { error: "Question set not found." };

  const parsed = setSchema.safeParse({
    title: formData.get("title"),
    description: formData.get("description") || undefined,
    grades: formData.getAll("grades"),
    subject: formData.get("subject"),
    simulationUrl: formData.get("simulationUrl") || undefined,
  });
  const bilingual = formData.get("bilingual") === "on";
  const paper = parseExamPaper(formData.get("paper"));
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const validationError = await validateGradesAndSubject(parsed.data.grades, parsed.data.subject);
  if (validationError) return { error: validationError };
  // The set's current subject was checked above; this is the one it is
  // moving to, so a teacher cannot hand a set over to another subject.
  await requireSubjectAccess(parsed.data.subject);

  await prisma.$transaction([
    prisma.questionSet.update({
      where: { id: setId },
      data: {
        title: parsed.data.title,
        description: parsed.data.description || null,
        subject: parsed.data.subject,
        simulationUrl: parsed.data.simulationUrl || null,
        bilingual,
        paper,
        ...(parsed.data.subject !== existing.subject && {
          position: await topPosition(parsed.data.subject),
        }),
      },
    }),
    prisma.questionSetGrade.deleteMany({ where: { questionSetId: setId } }),
    prisma.questionSetGrade.createMany({
      data: parsed.data.grades.map((grade) => ({ questionSetId: setId, grade })),
    }),
  ]);

  await logActivity(session, "set.update", `Edited set "${parsed.data.title}" (${parsed.data.subject})`, setId);
  revalidatePath("/admin/sets");
  revalidatePath(`/admin/sets/${setId}`);
  redirect(`/admin/sets/${setId}`);
}

export async function toggleQuestionSetActive(setId: string, isActive: boolean) {
  const { session, set } = await requireSetAccess(setId);
  if (!set) return;
  await prisma.questionSet.update({ where: { id: setId }, data: { isActive } });
  await logActivity(
    session,
    isActive ? "set.activate" : "set.deactivate",
    `${isActive ? "Activated" : "Deactivated"} set "${set.title}" (${set.subject})`,
    setId
  );
  revalidatePath("/admin/sets");
  revalidatePath(`/admin/sets/${setId}`);
}

const releaseSchema = z.array(z.string().min(1)).min(1).max(300);

/**
 * Releases or locks sets, several at once from the computer layout of
 * /admin/sets. Returns the ids it changed, which is what Undo there locks
 * again: a set that was already released is not among them.
 */
export async function setQuestionSetsReleased(setIds: string[], isReleased: boolean): Promise<string[]> {
  const ids = releaseSchema.parse(setIds);
  await requireStaff();
  const sets = await prisma.questionSet.findMany({
    where: { id: { in: ids }, isReleased: !isReleased },
    select: { id: true, title: true, subject: true },
  });
  if (sets.length === 0) return [];
  // All or none: one set of another teacher's subject refuses the lot.
  const session = await requireSubjectAccess(...new Set(sets.map((s) => s.subject)));

  const changed = sets.map((s) => s.id);
  await prisma.questionSet.updateMany({
    where: { id: { in: changed } },
    data: {
      isReleased,
      // Tells the sets' students about them (getStudentNav counts from this).
      // Only on a real release: a second click does not announce it again.
      ...(isReleased && { releasedAt: new Date() }),
    },
  });
  // The log and the pop-ups are written once the teacher has their page back.
  after(async () => {
    for (const set of sets) {
      await logActivity(
        session,
        isReleased ? "set.release" : "set.unrelease",
        `${isReleased ? "Released" : "Unreleased"} set "${set.title}" (${set.subject})`,
        set.id
      );
    }
    if (isReleased) await pushNewSets(changed);
  });
  revalidatePath("/admin/sets");
  for (const id of changed) revalidatePath(`/admin/sets/${id}`);
  return changed;
}

export async function toggleQuestionSetReleased(setId: string, isReleased: boolean) {
  await setQuestionSetsReleased([setId], isReleased);
}

async function changeDeadline(setId: string, dueAt: Date | null) {
  const { session, set } = await requireSetAccess(setId);
  if (!set) return;
  await prisma.questionSet.update({ where: { id: setId }, data: { dueAt } });
  await logActivity(
    session,
    "set.deadline",
    dueAt
      ? `Set the deadline of "${set.title}" (${set.subject}) to ${formatDue(dueAt)}`
      : `Removed the deadline of "${set.title}" (${set.subject})`,
    setId
  );
  revalidatePath("/admin/sets");
  revalidatePath(`/admin/sets/${setId}`);
}

export async function saveSetDeadline(setId: string, formData: FormData) {
  // Both boxes are required, so an unreadable date never comes from the form.
  const dueAt = localInputToDate(`${formData.get("dueDate")}T${formData.get("dueTime")}`);
  if (dueAt) await changeDeadline(setId, dueAt);
}

export async function clearSetDeadline(setId: string) {
  await changeDeadline(setId, null);
}

/**
 * Moves a set one place up or down among the sets in one folder of
 * /admin/sets: its subject and `grade` (null for sets with no grade). The
 * position is kept across the whole subject, since a set can sit in several
 * grade folders, so the set moves to just past its neighbour in the folder
 * and the subject's sets are renumbered 0, 1, 2... in that order. Chapters
 * keep their own order whatever the position (src/lib/set-order.ts).
 */
export async function moveQuestionSet(
  setId: string,
  grade: string | null,
  direction: "up" | "down",
  /** The open tab, so the set moves past its neighbour there; null for all. */
  kind: SetKind | null = null,
  /** Only past sets of the same exam paper, where the list keeps the papers apart. */
  withinPaper = false
) {
  const { set } = await requireSetAccess(setId);
  if (!set) return;

  const subjectSets = await prisma.questionSet.findMany({
    where: { subject: set.subject },
    orderBy: [{ position: "asc" }, { createdAt: "desc" }, { id: "desc" }],
    select: { id: true, title: true, position: true, paper: true, grades: { select: { grade: true } } },
  });
  // The order the page lists them in, so "up" means up on screen.
  const folder = inChapterOrder(
    subjectSets.filter(
      (s) =>
        (grade === null ? s.grades.length === 0 : s.grades.some((g) => g.grade === grade)) &&
        (kind === null || setKind(s.title) === kind) &&
        // A form's button adds its FormData here, so only a real true counts.
        (withinPaper !== true || s.paper === set.paper)
    ),
    () => grade
  );
  const from = folder.findIndex((s) => s.id === setId);
  const to = direction === "up" ? from - 1 : from + 1;
  if (from < 0 || !canSwap(folder[from], folder[to], grade)) return;

  const order = subjectSets.map((s) => s.id).filter((id) => id !== setId);
  const neighbourAt = order.indexOf(folder[to].id);
  order.splice(direction === "up" ? neighbourAt : neighbourAt + 1, 0, setId);

  const oldPosition = new Map(subjectSets.map((s) => [s.id, s.position]));
  await prisma.$transaction(
    order
      .map((id, position) => ({ id, position }))
      .filter(({ id, position }) => oldPosition.get(id) !== position)
      .map(({ id, position }) =>
        prisma.questionSet.update({ where: { id }, data: { position } })
      )
  );

  revalidatePath("/admin/sets");
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/sets");
}

export async function deleteQuestionSet(setId: string) {
  const { session, set } = await requireSetAccess(setId);
  if (!set) return;

  const count = await prisma.submission.count({ where: { question: { questionSetId: setId } } });
  if (count > 0) {
    throw new Error(
      "This set already has student submissions and cannot be deleted. Deactivate it instead."
    );
  }

  await prisma.questionSet.delete({ where: { id: setId } });
  await logActivity(session, "set.delete", `Deleted set "${set.title}" (${set.subject})`, setId);
  revalidatePath("/admin/sets");
}
