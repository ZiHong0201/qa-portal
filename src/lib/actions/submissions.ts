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
import type { Session } from "next-auth";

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

/** A verdict on a written answer, as a marking form sends it. */
type Mark = { decision: "APPROVED" | "REJECTED"; points: number; comment: string | null };

/**
 * The verdict, marks and comment a marking form sent, with the marks clamped
 * to what the question is worth. A rejected answer is worth nothing, whatever
 * the marks box said.
 */
function readMark(formData: FormData, maxPoints: number): Mark | null {
  const decision = formData.get("decision");
  if (decision !== "APPROVED" && decision !== "REJECTED") return null;
  const rawPoints = Number(formData.get("points"));
  const points =
    decision === "APPROVED"
      ? Math.min(Math.max(Number.isFinite(rawPoints) ? Math.round(rawPoints) : 0, 0), maxPoints)
      : 0;
  // Optional note to the student, shown with their marks.
  const comment =
    String(formData.get("comment") ?? "").trim().slice(0, MAX_TEACHER_COMMENT) || null;
  return { decision, points, comment };
}

/** "3/4" or "wrong (0/4)", for the activity log and the marking page. */
function markLabel(decision: string, points: number, max: number): string {
  return decision === "APPROVED" ? `${points}/${max}` : `wrong (0/${max})`;
}

/** What a marking action reports back to the marking page. */
export type MarkResult =
  | { ok: true; submissionId: string; message: string }
  | { ok: false; error: string };

/**
 * A written answer by a student this person may mark: a teacher marks their
 * own centres' answers. Multiple-choice answers mark themselves and are never
 * touched here. Null when there is no such answer.
 */
async function findMarkable(submissionId: string, session: Session) {
  if (typeof submissionId !== "string") return null;
  return prisma.submission.findFirst({
    where: {
      id: submissionId,
      student: await visibleStudentsWhere(session),
      question: { type: "FREE_RESPONSE" },
    },
    include: {
      question: {
        select: { points: true, questionSet: { select: { title: true } } },
      },
      student: { select: { name: true } },
    },
  });
}

/**
 * Every page that shows the answer's marks. Points are never stored as a
 * running total: the balance, scoreboard, student list and set pages all sum
 * pointsAwarded when they render, so refreshing them (the dashboard layout
 * covers the nav balance, home, sets and Marked pages) is all a change of marks
 * needs to come out right everywhere.
 */
function revalidateMarks() {
  revalidatePath("/admin/review");
  revalidatePath("/dashboard", "layout");
}

const ALREADY_MARKED = "Someone has already marked that answer. Change it under Recently marked.";

export async function reviewSubmission(
  submissionId: string,
  formData: FormData
): Promise<MarkResult> {
  // Marking is the teaching job, so teachers do it too. The reviewer is
  // recorded on the submission either way, which is what makes it answerable
  // later for who awarded the marks.
  const session = await requireStaff();

  const submission = await findMarkable(submissionId, session);
  if (!submission) return { ok: false, error: "That answer could not be found." };
  // Two teachers on the same pile, or a double click: the first mark stands,
  // and changing it is a separate, deliberate step.
  if (submission.status !== "PENDING") return { ok: false, error: ALREADY_MARKED };

  const max = submission.question.points;
  const mark = readMark(formData, max);
  if (!mark) return { ok: false, error: "Choose Approve or Reject." };

  const markedAt = new Date();
  // Updates only while the answer is still pending, so of two marks racing
  // the second finds nothing to change instead of overwriting the first.
  const [updated] = await prisma.$transaction([
    prisma.submission.updateMany({
      where: { id: submission.id, status: "PENDING" },
      data: {
        status: mark.decision,
        pointsAwarded: mark.points,
        reviewedAt: markedAt,
        reviewerId: session.user.id,
        teacherComment: mark.comment,
        // Shows the student a "marked" badge until they open their marks.
        markUnseen: true,
      },
    }),
    // Photos of the working are kept for a month after marking, so the
    // student can look back at them with their marks, then deleted by the
    // daily cron (lib/answer-photos.server).
    prisma.submissionPhoto.updateMany({
      where: { submissionId: submission.id },
      data: { deleteAfter: photoDeleteAfter(markedAt) },
    }),
  ]);
  if (updated.count === 0) return { ok: false, error: ALREADY_MARKED };

  const label = markLabel(mark.decision, mark.points, max);
  await logActivity(
    session,
    mark.decision === "APPROVED" ? "grading.approve" : "grading.reject",
    `Marked ${submission.student.name}'s answer in "${submission.question.questionSet.title}" ${mark.decision === "APPROVED" ? `(${label})` : label}`,
    submission.studentId
  );

  // An approved answer grows the pet on the day it is marked, which is the
  // day the student learns it counted.
  if (mark.decision === "APPROVED") {
    after(() => recordCorrectAnswer(submission.studentId));
  }

  revalidateMarks();
  return {
    ok: true,
    submissionId: submission.id,
    message: `Marked ${submission.student.name}'s answer ${label}.`,
  };
}

/**
 * Puts a mark right: a new verdict, marks or comment for an answer that was
 * already marked.
 *
 * The answer's pointsAwarded is replaced, not added to, and every total in
 * the portal is summed from it when it renders, so the first mark's points
 * are taken back and the new ones given in the same write. A student who has
 * already spent the first mark's points may be left with a smaller balance
 * than they expected - the same as when a teacher clears their answers.
 */
export async function remarkSubmission(
  submissionId: string,
  formData: FormData
): Promise<MarkResult> {
  const session = await requireStaff();

  const submission = await findMarkable(submissionId, session);
  if (!submission) return { ok: false, error: "That answer could not be found." };
  if (submission.status !== "APPROVED" && submission.status !== "REJECTED") {
    return { ok: false, error: "That answer is not marked yet." };
  }

  const max = submission.question.points;
  const mark = readMark(formData, max);
  if (!mark) return { ok: false, error: "Choose Approve or Reject." };

  const changed =
    mark.decision !== submission.status ||
    mark.points !== submission.pointsAwarded ||
    mark.comment !== submission.teacherComment;
  if (!changed) return { ok: true, submissionId: submission.id, message: "Nothing changed." };

  // Only while the answer still carries the mark this teacher was looking
  // at: if someone changed or undid it meanwhile, theirs stands.
  const updated = await prisma.submission.updateMany({
    where: {
      id: submission.id,
      status: submission.status,
      pointsAwarded: submission.pointsAwarded,
    },
    data: {
      status: mark.decision,
      pointsAwarded: mark.points,
      reviewedAt: new Date(),
      reviewerId: session.user.id,
      teacherComment: mark.comment,
      // The student is told again, so they see the corrected mark rather
      // than remembering the wrong one.
      markUnseen: true,
    },
  });
  if (updated.count === 0) {
    return { ok: false, error: "That mark changed while you were editing it. Reload and try again." };
  }

  const before = markLabel(submission.status, submission.pointsAwarded, max);
  const now = markLabel(mark.decision, mark.points, max);
  await logActivity(
    session,
    "grading.remark",
    `Changed the mark on ${submission.student.name}'s answer in "${submission.question.questionSet.title}" from ${before} to ${now}`,
    submission.studentId
  );

  // The pet grows from a correct answer once. A rejected answer turned
  // right grows it now; one that was already right grew it the first time.
  // Pets never shrink, so a right answer turned wrong keeps its growth.
  if (submission.status === "REJECTED" && mark.decision === "APPROVED") {
    after(() => recordCorrectAnswer(submission.studentId));
  }

  revalidateMarks();
  return {
    ok: true,
    submissionId: submission.id,
    message: `Changed ${submission.student.name}'s mark from ${before} to ${now}.`,
  };
}

/**
 * Undoes a mark: the answer goes back to the pending pile as if it had never
 * been marked, its points are taken back, and the student's "newly marked"
 * notice for it goes, since there is no mark left to see.
 *
 * Meant for the moment just after a misclick - the marking page offers it for
 * a few seconds after each mark - but it works on any marked written answer.
 */
export async function undoReview(submissionId: string): Promise<MarkResult> {
  const session = await requireStaff();

  const submission = await findMarkable(submissionId, session);
  if (!submission) return { ok: false, error: "That answer could not be found." };
  if (submission.status !== "APPROVED" && submission.status !== "REJECTED") {
    return { ok: false, error: "That answer is not marked." };
  }

  const [updated] = await prisma.$transaction([
    prisma.submission.updateMany({
      where: { id: submission.id, status: { in: ["APPROVED", "REJECTED"] } },
      data: {
        status: "PENDING",
        pointsAwarded: 0,
        reviewedAt: null,
        reviewerId: null,
        teacherComment: null,
        markUnseen: false,
      },
    }),
    // Back to waiting for a mark, so the working is kept until it gets one.
    prisma.submissionPhoto.updateMany({
      where: { submissionId: submission.id },
      data: { deleteAfter: null },
    }),
  ]);
  if (updated.count === 0) return { ok: false, error: "That answer is not marked." };

  await logActivity(
    session,
    "grading.undo",
    `Undid the mark on ${submission.student.name}'s answer in "${submission.question.questionSet.title}" (was ${markLabel(submission.status, submission.pointsAwarded, submission.question.points)}); it is back in Pending review`,
    submission.studentId
  );

  revalidateMarks();
  return {
    ok: true,
    submissionId: submission.id,
    message: `Undone. ${submission.student.name}'s answer is back in the pending list.`,
  };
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
