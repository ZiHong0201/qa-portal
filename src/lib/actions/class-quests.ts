"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/activity.server";
import { canAssignCentre, requireStaff, visibleCentreIds } from "@/lib/permissions";
import { getGradeNames } from "@/lib/grades";
import { getSubjectNames } from "@/lib/subjects";
import { isSuspended, suspendedError } from "@/lib/suspension";
import { getUiLang } from "@/lib/i18n.server";
import { homeText } from "@/lib/text/home";
import { questTally } from "@/lib/class-quests.server";
import {
  QUEST_MAX_BONUS,
  QUEST_MAX_TARGET,
  QUEST_TITLE_MAX_LENGTH,
  questWeekStart,
} from "@/lib/class-quests";
import type { FormState } from "./auth";

const questSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Give the quest a title.")
    .max(QUEST_TITLE_MAX_LENGTH, `Keep the title to ${QUEST_TITLE_MAX_LENGTH} characters.`),
  grade: z.string().trim().min(1, "Choose a grade."),
  centreId: z.string().trim(),
  subject: z.string().trim(),
  week: z.enum(["this", "next"]),
  target: z.coerce
    .number()
    .int("The target must be a whole number.")
    .min(1, "The target must be at least 1.")
    .max(QUEST_MAX_TARGET, "That target is too large."),
  bonusPoints: z.coerce
    .number()
    .int("The bonus must be a whole number.")
    .min(0, "The bonus can't be negative.")
    .max(QUEST_MAX_BONUS, `Keep the bonus to ${QUEST_MAX_BONUS} marks or fewer.`),
});

export async function createClassQuest(_prev: FormState, formData: FormData): Promise<FormState> {
  const session = await requireStaff();
  const parsed = questSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const data = parsed.data;

  const [grades, subjects, visible] = await Promise.all([
    getGradeNames(),
    getSubjectNames(),
    visibleCentreIds(session),
  ]);
  if (!grades.includes(data.grade)) return { error: "Choose a grade from the list." };
  if (data.subject && !subjects.includes(data.subject)) return { error: "Choose a subject from the list." };

  const centreId = data.centreId || null;
  if (!canAssignCentre(visible, centreId)) {
    return { error: "Choose one of your own centres: only the super admin can set a quest for every centre." };
  }

  const quest = await prisma.classQuest.create({
    data: {
      title: data.title,
      grade: data.grade,
      centreId,
      subject: data.subject || null,
      weekStart: questWeekStart(data.week),
      target: data.target,
      bonusPoints: data.bonusPoints,
      createdById: session.user.id,
    },
    select: { id: true },
  });
  await logActivity(
    session,
    "quest.create",
    `Created quest "${data.title}" for ${data.grade}${data.subject ? ` ${data.subject}` : ""} (target ${data.target}, bonus ${data.bonusPoints})`,
    quest.id
  );

  revalidatePath("/admin/quests");
  revalidatePath("/dashboard");
  return {};
}

/**
 * Removes a quest. Bonuses already claimed stay with the students who claimed
 * them - they are ordinary point adjustments by then.
 */
export async function deleteClassQuest(questId: string): Promise<void> {
  const session = await requireStaff();
  const visible = await visibleCentreIds(session);
  const quest = await prisma.classQuest.findUnique({
    where: { id: questId },
    select: { centreId: true, title: true, grade: true },
  });
  if (!quest || !canAssignCentre(visible, quest.centreId)) return;
  await prisma.classQuest.delete({ where: { id: questId } });
  await logActivity(session, "quest.delete", `Deleted quest "${quest.title}" for ${quest.grade}`, questId);
  revalidatePath("/admin/quests");
  revalidatePath("/dashboard");
}

export type QuestClaimResult = { error?: string; claimed?: number };

/**
 * A student claims a finished quest's bonus. They must be in the class and
 * have answered at least one of the questions that got it there.
 */
export async function claimClassQuest(questId: string): Promise<QuestClaimResult> {
  const [session, lang] = await Promise.all([auth(), getUiLang()]);
  const t = homeText[lang];
  if (!session || session.user.role !== "STUDENT") return { error: t.questStudentsOnly };
  const studentId = session.user.id;
  if (await isSuspended(studentId)) return { error: suspendedError(lang) };

  const [quest, student] = await Promise.all([
    prisma.classQuest.findUnique({ where: { id: questId } }),
    prisma.user.findUnique({
      where: { id: studentId },
      select: { grade: true, centreId: true, subjects: { select: { subject: true } } },
    }),
  ]);
  if (!quest || !student) return { error: t.questGone };
  const inClass =
    student.grade === quest.grade &&
    (quest.centreId === null || quest.centreId === student.centreId) &&
    (quest.subject === null || student.subjects.some((s) => s.subject === quest.subject));
  if (!inClass) return { error: t.questGone };

  const tally = await questTally(quest);
  let total = 0;
  for (const n of tally.values()) total += n;
  if (total < quest.target) return { error: t.questNotDone };
  if (!tally.get(studentId)) return { error: t.questNoShare };

  try {
    await prisma.$transaction([
      // The unique (questId, studentId) is the real guard against a double claim.
      prisma.classQuestClaim.create({ data: { questId, studentId, points: quest.bonusPoints } }),
      ...(quest.bonusPoints > 0
        ? [
            prisma.pointAdjustment.create({
              data: {
                studentId,
                amount: quest.bonusPoints,
                reason: `Class quest: ${quest.title}`,
                createdById: quest.createdById,
              },
            }),
          ]
        : []),
    ]);
  } catch {
    return { error: t.questAlreadyClaimed };
  }

  revalidatePath("/dashboard");
  return { claimed: quest.bonusPoints };
}
