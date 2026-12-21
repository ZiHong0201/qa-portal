"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { requireStaff, visibleStudentsWhere } from "@/lib/permissions";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { isSuspended, suspendedError } from "@/lib/suspension";
import { getUiLang } from "@/lib/i18n.server";
import { setsText } from "@/lib/text/sets";
import { Prisma } from "@/generated/prisma/client";
import { recordCorrectAnswer } from "@/lib/study-pet.server";
import { del } from "@vercel/blob";
import {
  isOwnAnswerPhotoUrl,
  MAX_ANSWER_PHOTOS,
  needsPhoto,
  needsText,
} from "@/lib/answer-photos";
import { photoDeleteAfter } from "@/lib/answer-photos.server";
import type { FormState } from "./auth";
import { logActivity } from "@/lib/activity.server";

/**
 * The second of two answers to the same question, refused by the unique index
 * on (questionId, studentId).
 *
 * P2002 is Prisma's code for that, but through the libsql adapter it never
 * arrives: the violation comes back as P2039, a generic "database error"
 * carrying SQLite's own message. Checking only P2002 meant a double submit -
 * two tabs, or a double tap that raced - reached the student as an error page
 * instead of "You have already answered this question." (The data was always
 * safe; the index refused the second row either way.) P2002 is kept for the
 * day the adapter starts mapping it properly.
 */
function isDuplicateSubmission(error: unknown): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) return false;
  if (error.code === "P2002") return true;
  return error.code === "P2039" && /UNIQUE constraint failed/i.test(error.message);
}

export type SubmitAnswerState = FormState & {
  result?: {
    status: "CORRECT" | "INCORRECT" | "PENDING";
    pointsAwarded: number;
    correctAnswerText: string | null;
    explanation: string | null;
    /** The photos of the working sent with a written answer, if any. */
    photoUrls?: string[];
  };
};

// Deliberately does NOT call revalidatePath: this route can render 60+
// questions, and any revalidation here forced Next.js to re-fetch/re-render
// the whole set (plus the shared nav's points balance) on every single
// answer, making "Submit answer" take 2-3+ seconds. The FlashcardDeck and
// nav update themselves from `result` / next real navigation instead, so
// submitting feels instant. The set-list page's "answered" counts and the
// nav's points balance go stale until the student's next full navigation -
// an acceptable tradeoff for how much faster each answer feels.
/**
 * Integrity signals travel with the answer. They come from the browser, so a
 * determined student could forge them - which is exactly why they are context
 * for a teacher rather than anything the portal acts on automatically. Values
 * are clamped so a bad or hostile number cannot poison the admin view.
 */
function readSignals(formData: FormData) {
  const num = (key: string, max: number) => {
    const raw = Number(formData.get(key));
    if (!Number.isFinite(raw) || raw < 0) return 0;
    return Math.min(Math.round(raw), max);
  };
  return {
    // A day is far longer than any real answer; anything above it is a tab
    // left open overnight, which says nothing useful.
    secondsTaken: num("secondsTaken", 86_400),
    awayCount: num("awayCount", 1_000),
    awaySeconds: num("awaySeconds", 86_400),
    pasteAttempts: num("pasteAttempts", 1_000),
  };
}

export async function submitAnswer(
  questionId: string,
  _prevState: SubmitAnswerState,
  formData: FormData
): Promise<SubmitAnswerState> {
  // Every message below is read by the student, so it comes back in the
  // language they picked for the portal.
  const lang = await getUiLang();
  const t = setsText[lang];
  const session = await auth();
  if (!session) return { error: t.mustLogIn };
  // Parents only read their children's progress; they never answer.
  if (session.user.role === "PARENT") return { error: t.mustLogIn };
  if (await isSuspended(session.user.id)) return { error: suspendedError(lang) };

  const signals = readSignals(formData);

  const question = await prisma.question.findUnique({
    where: { id: questionId },
    include: { choices: true, questionSet: { select: { isActive: true, isReleased: true } } },
  });
  if (!question || !question.isActive || !question.questionSet.isActive) {
    return { error: t.questionUnavailable };
  }
  if (!question.questionSet.isReleased) {
    return { error: t.setNotReleased };
  }

  if (question.type === "MULTIPLE_CHOICE") {
    const choiceId = formData.get("choiceId");
    if (!choiceId || typeof choiceId !== "string") {
      return { error: t.selectAnswer };
    }
    const choice = question.choices.find((c) => c.id === choiceId);
    if (!choice) return { error: t.invalidChoice };

    try {
      await prisma.submission.create({
        data: {
          questionId,
          studentId: session.user.id,
          selectedChoiceId: choice.id,
          status: choice.isCorrect ? "CORRECT" : "INCORRECT",
          pointsAwarded: choice.isCorrect ? question.points : 0,
          ...signals,
        },
      });
    } catch (error) {
      if (isDuplicateSubmission(error)) {
        return { error: t.alreadyAnswered };
      }
      throw error;
    }

    // Growing the pet waits until the answer has gone back, so a correct
    // answer is not one database round trip slower than a wrong one. Only
    // students have pets; staff trying a set grow nothing.
    if (choice.isCorrect && session.user.role === "STUDENT") {
      const studentId = session.user.id;
      after(() => recordCorrectAnswer(studentId));
    }

    return {
      result: {
        status: choice.isCorrect ? "CORRECT" : "INCORRECT",
        pointsAwarded: choice.isCorrect ? question.points : 0,
        correctAnswerText: question.choices.find((c) => c.isCorrect)?.text ?? null,
        explanation: question.explanation,
      },
    };
  }

  // A written answer: typed, photos of the working on paper, or both,
  // depending on what the question asks for.
  const mode = question.answerMode;
  const rawText = formData.get("answerText");
  const answerText = typeof rawText === "string" ? rawText.trim() : "";
  if (needsText(mode) && answerText.length === 0) {
    return { error: t.enterAnswer };
  }

  const photoUrls = needsPhoto(mode)
    ? [...new Set(formData.getAll("photoUrl").filter((u): u is string => typeof u === "string"))]
    : [];
  if (needsPhoto(mode) && photoUrls.length === 0) return { error: t.addPhotoFirst };
  if (
    photoUrls.length > MAX_ANSWER_PHOTOS ||
    photoUrls.some((url) => !isOwnAnswerPhotoUrl(url, session.user.id, questionId))
  ) {
    return { error: t.photoProblem };
  }

  try {
    await prisma.submission.create({
      data: {
        questionId,
        studentId: session.user.id,
        answerText: answerText || null,
        status: "PENDING",
        pointsAwarded: 0,
        ...signals,
        photos: { create: photoUrls.map((url, order) => ({ url, order })) },
      },
    });
  } catch (error) {
    if (isDuplicateSubmission(error)) {
      return { error: t.alreadyAnswered };
    }
    throw error;
  }

  return {
    result: {
      status: "PENDING",
      pointsAwarded: 0,
      correctAnswerText: null,
      explanation: null,
      photoUrls,
    },
  };
}

/**
 * Deletes a photo the student took but then removed before submitting, so a
 * retake doesn't leave the old photo in storage. Only their own photos, and
 * only ones not already part of a submitted answer.
 */
export async function deleteDraftAnswerPhoto(url: string): Promise<void> {
  const session = await auth();
  if (!session || typeof url !== "string" || !isOwnAnswerPhotoUrl(url, session.user.id)) return;
  const used = await prisma.submissionPhoto.findFirst({ where: { url }, select: { id: true } });
  if (used) return;
  await del(url).catch(() => {});
}

const MAX_TEACHER_COMMENT = 1000;

export async function reviewSubmission(submissionId: string, formData: FormData) {
  // Marking is the teaching job, so teachers do it too. The reviewer is
  // recorded on the submission either way, which is what makes it answerable
  // later for who awarded the marks.
  const session = await requireStaff();

  const decision = formData.get("decision");
  if (decision !== "APPROVED" && decision !== "REJECTED") {
    throw new Error("Invalid decision");
  }

  // Only the work of students this person may see: a teacher marks their own
  // centres' answers.
  const submission = await prisma.submission.findFirst({
    where: { id: submissionId, student: await visibleStudentsWhere(session) },
    include: {
      question: { include: { questionSet: { select: { title: true } } } },
      student: { select: { name: true } },
    },
  });
  if (!submission) throw new Error("Submission not found");
  if (submission.status !== "PENDING") throw new Error("Already reviewed");

  const rawPoints = Number(formData.get("points"));
  const points =
    decision === "APPROVED"
      ? Math.min(Math.max(Number.isFinite(rawPoints) ? rawPoints : 0, 0), submission.question.points)
      : 0;

  // Optional note to the student, shown with their marks.
  const comment =
    String(formData.get("comment") ?? "").trim().slice(0, MAX_TEACHER_COMMENT) || null;

  const markedAt = new Date();
  await prisma.$transaction([
    prisma.submission.update({
      where: { id: submissionId },
      data: {
        status: decision,
        pointsAwarded: points,
        reviewedAt: markedAt,
        reviewerId: session.user.id,
        teacherComment: comment,
        // Shows the student a "marked" badge until they open their marks.
        markUnseen: true,
      },
    }),
    // Photos of the working are kept for a month after marking, so the
    // student can look back at them with their marks, then deleted by the
    // daily cron (lib/answer-photos.server).
    prisma.submissionPhoto.updateMany({
      where: { submissionId },
      data: { deleteAfter: photoDeleteAfter(markedAt) },
    }),
  ]);

  await logActivity(
    session,
    decision === "APPROVED" ? "grading.approve" : "grading.reject",
    decision === "APPROVED"
      ? `Marked ${submission.student.name}'s answer in "${submission.question.questionSet.title}" (${points}/${submission.question.points})`
      : `Marked ${submission.student.name}'s answer in "${submission.question.questionSet.title}" wrong (0/${submission.question.points})`,
    submission.studentId
  );

  // An approved answer grows the pet on the day it is marked, which is the
  // day the student learns it counted.
  if (decision === "APPROVED") {
    after(() => recordCorrectAnswer(submission.studentId));
  }

  revalidatePath("/admin/review");
  revalidatePath("/dashboard");
}

/**
 * The student has opened their marked answers: the ones shown to them stop
 * counting as new, and the badge on their bar and home page goes. Only the
 * answers that were on the page, so one marked a moment later still shows.
 */
export async function markMarksSeen(submissionIds: string[]): Promise<void> {
  const session = await auth();
  if (!session || session.user.role !== "STUDENT") return;
  const ids = (Array.isArray(submissionIds) ? submissionIds : [])
    .filter((id): id is string => typeof id === "string")
    .slice(0, 200);
  if (ids.length === 0) return;
  await prisma.submission.updateMany({
    where: { id: { in: ids }, studentId: session.user.id, markUnseen: true },
    data: { markUnseen: false },
  });
}
