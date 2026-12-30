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
import { randomUUID } from "crypto";
import { z } from "zod";
import {
  answerWith,
  isOwnAnswerPhotoUrl,
  MAX_ANSWER_PHOTOS,
  needsPhoto,
  needsText,
} from "@/lib/answer-photos";
import { type Mark, markLabel, saveFirstMark, saveFirstMarks } from "@/lib/marking.server";
import type { FormState } from "./auth";
import { logActivity } from "@/lib/activity.server";
import type { AutoNote } from "@/lib/auto-mark";
import type { UndoneMark } from "@/lib/undone-mark";
import type { IntegritySignals } from "@/lib/integrity";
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
function clampSignals(read: (key: keyof IntegritySignals) => unknown) {
  const num = (key: keyof IntegritySignals, max: number) => {
    const raw = Number(read(key));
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

  const signals = clampSignals((key) => formData.get(key));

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
  // depending on what the question asks for. The page now sends these through
  // submitWrittenAnswers; this stays for a page left open from before that.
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

/** A written answer as saved, for the page to show in place of its answer box. */
export type SentAnswer = {
  status: string;
  pointsAwarded: number;
  answerText: string | null;
  photos: string[];
};

export type SendWrittenState = { error: string } | { sent: Record<string, SentAnswer> };

const WrittenInput = z.object({
  answers: z
    .array(z.object({ questionId: z.string(), text: z.string(), paper: z.boolean() }))
    .min(1)
    .max(50),
  photoUrls: z.array(z.string()).max(MAX_ANSWER_PHOTOS),
  signals: z.record(z.string(), z.unknown()),
});

/**
 * Sends a student's answers to one written question: every part they have
 * done, each typed or on the photos of their paper (`paper`). Each part is
 * still an answer of its own, marked on its own; the photos are on every part
 * they hold.
 *
 * All or nothing, so a failure never leaves the student guessing which parts
 * went. A part that was already sent, by another tab or by a press whose reply
 * was lost on the way, comes back as it was saved: sending again is safe.
 */
export async function submitWrittenAnswers(input: z.input<typeof WrittenInput>): Promise<SendWrittenState> {
  const lang = await getUiLang();
  const t = setsText[lang];
  const session = await auth();
  if (!session || session.user.role === "PARENT") return { error: t.mustLogIn };
  const studentId = session.user.id;
  if (await isSuspended(studentId)) return { error: suspendedError(lang) };

  const parsed = WrittenInput.safeParse(input);
  if (!parsed.success) return { error: t.questionUnavailable };
  const { answers, signals } = parsed.data;
  const photoUrls = [...new Set(parsed.data.photoUrls)];
  const ids = answers.map((a) => a.questionId);

  const questions = await prisma.question.findMany({
    where: { id: { in: ids }, isActive: true, type: "FREE_RESPONSE", questionSet: { isActive: true } },
    select: { id: true, stemId: true, answerMode: true, points: true, questionSet: { select: { isReleased: true } } },
  });
  const byId = new Map(questions.map((q) => [q.id, q]));
  const stemId = questions[0]?.stemId ?? null;
  // The parts of one question, or a question that stands alone.
  if (byId.size !== ids.length || (ids.length > 1 && !(stemId && questions.every((q) => q.stemId === stemId)))) {
    return { error: t.questionUnavailable };
  }
  if (questions.some((q) => !q.questionSet.isReleased)) return { error: t.setNotReleased };

  if (photoUrls.length > 0) {
    // Taken for this question: a photo is stored under the first part that
    // was open when it was taken, whichever parts it holds.
    const parts = stemId
      ? (await prisma.question.findMany({ where: { stemId }, select: { id: true } })).map((q) => q.id)
      : ids;
    if (photoUrls.some((url) => !parts.some((id) => isOwnAnswerPhotoUrl(url, studentId, id)))) {
      return { error: t.photoProblem };
    }
  }

  const ready = answers.map((a) => ({
    ...a,
    uses: answerWith(byId.get(a.questionId)!.answerMode, a.text, a.paper && photoUrls.length > 0),
  }));
  if (ready.some((a) => !a.uses)) return { error: photoUrls.length > 0 ? t.enterAnswer : t.addPhotoFirst };

  // The time on the page is shared out by marks, so a set's total stays true.
  // Paper answers record nothing: the phone is put down to write, which would
  // read as leaving the question.
  const { secondsTaken, ...away } = clampSignals((key) => signals[key]);
  const allMarks = questions.reduce((sum, q) => sum + q.points, 0) || 1;

  const alreadySent = () =>
    prisma.submission.findMany({
      where: { studentId, questionId: { in: ids } },
      select: {
        questionId: true,
        status: true,
        pointsAwarded: true,
        answerText: true,
        photos: { orderBy: { order: "asc" }, select: { url: true } },
      },
    });

  for (let tries = 0; ; tries++) {
    const had = new Set((await alreadySent()).map((s) => s.questionId));
    const fresh = ready.filter((a) => !had.has(a.questionId));
    const now = Date.now();
    const rows = fresh.map((a, i) => ({
      id: randomUUID(),
      questionId: a.questionId,
      studentId,
      answerText: a.uses!.text ? a.text.trim() : null,
      status: "PENDING" as const,
      pointsAwarded: 0,
      // A moment apart, so the marking page keeps the parts in order.
      createdAt: new Date(now + i),
      ...(a.uses!.photo
        ? {}
        : { secondsTaken: Math.round((secondsTaken * byId.get(a.questionId)!.points) / allMarks), ...away }),
    }));
    const photos = fresh.flatMap((a, i) =>
      a.uses!.photo ? photoUrls.map((url, order) => ({ url, order, submissionId: rows[i].id })) : []
    );
    try {
      if (rows.length > 0) {
        await prisma.$transaction([
          prisma.submission.createMany({ data: rows }),
          ...(photos.length > 0 ? [prisma.submissionPhoto.createMany({ data: photos })] : []),
        ]);
      }
      break;
    } catch (error) {
      // Another tab sent one of them in between: look again, once.
      if (tries > 0 || !isDuplicateSubmission(error)) throw error;
    }
  }

  return {
    sent: Object.fromEntries(
      (await alreadySent()).map((s) => [
        s.questionId,
        {
          status: s.status,
          pointsAwarded: s.pointsAwarded,
          answerText: s.answerText,
          photos: s.photos.map((p) => p.url),
        },
      ])
    ),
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

/**
 * The marks and comment a marking form sent, with the marks clamped to what
 * the question is worth. The marks settle the verdict, the same way Claude's
 * do: 0 is REJECTED ("Not accepted"), anything more is APPROVED. So 0 never
 * reaches the student as "Approved!" or counts as a right answer.
 */
function readMark(formData: FormData, maxPoints: number): Mark | null {
  // A page left open from before still has a Reject button, which means 0
  // whatever its marks box says.
  const rejected = formData.get("decision") === "REJECTED";
  const raw = String(formData.get("points") ?? "").trim();
  const typed = rejected ? 0 : raw === "" ? NaN : Number(raw);
  if (!Number.isFinite(typed)) return null;
  return toMark(typed, String(formData.get("comment") ?? ""), maxPoints);
}

function toMark(typed: number, note: string, maxPoints: number): Mark {
  const points = Math.min(Math.max(Math.round(typed), 0), maxPoints);
  // Optional note to the student, shown with their marks.
  return { decision: points > 0 ? "APPROVED" : "REJECTED", points, comment: cleanComment(note) || null };
}

function cleanComment(note: string): string {
  return note.trim().slice(0, MAX_TEACHER_COMMENT);
}

/** What a marking action reports back to the marking page. */
export type MarkResult =
  | {
      ok: true;
      submissionId: string;
      /** Every answer marked, when it was a whole question's. */
      submissionIds?: string[];
      message: string;
    }
  | { ok: false; error: string };

/**
 * A written answer by a student this person may mark: a teacher marks their
 * own centres' answers. Multiple-choice answers mark themselves and are never
 * touched here. Null when there is no such answer.
 */
async function findMarkable(submissionId: string, session: Session) {
  if (typeof submissionId !== "string") return null;
  return (await findAllMarkable([submissionId], session))[0] ?? null;
}

async function findAllMarkable(submissionIds: string[], session: Session) {
  return prisma.submission.findMany({
    where: {
      id: { in: submissionIds },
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
  if (!mark) return { ok: false, error: "Choose the marks first." };

  if (!(await saveFirstMark(submission, mark, session.user.id))) return { ok: false, error: ALREADY_MARKED };

  const label = markLabel(mark.decision, mark.points, max);
  await logActivity(
    session,
    mark.decision === "APPROVED" ? "grading.approve" : "grading.reject",
    `Marked ${submission.student.name}'s answer in "${submission.question.questionSet.title}" ${mark.decision === "APPROVED" ? `(${label})` : label}`,
    submission.studentId
  );

  revalidateMarks();
  return {
    ok: true,
    submissionId: submission.id,
    message: `Marked ${submission.student.name}'s answer ${label}.`,
  };
}

const PhotoMarks = z
  .array(z.object({ submissionId: z.string(), points: z.number(), comment: z.string() }))
  .min(1)
  .max(50);

/**
 * Marks the parts of one question that a student answered on the same paper,
 * all at once: the marking page shows the photo a single time, with one
 * Marked for everything on it. Each part is still an answer of its own, with
 * its own marks and comment. A part someone else has marked meanwhile keeps
 * their mark.
 */
export async function reviewPhotoAnswers(input: z.input<typeof PhotoMarks>): Promise<MarkResult> {
  const session = await requireStaff();
  const parsed = PhotoMarks.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Choose the marks first." };

  const found = await findAllMarkable(parsed.data.map((m) => m.submissionId), session);
  const byId = new Map(found.map((s) => [s.id, s]));
  if (byId.size !== parsed.data.length) return { ok: false, error: "One of those answers could not be found. Reload the page." };
  const { student, studentId } = found[0];
  if (found.some((s) => s.studentId !== studentId)) return { ok: false, error: "Those answers are not one student's." };

  const waiting = parsed.data
    .map((m) => ({ submission: byId.get(m.submissionId)!, mark: toMark(m.points, m.comment, byId.get(m.submissionId)!.question.points) }))
    .filter((m) => m.submission.status === "PENDING");
  const saved = waiting.length > 0 ? new Set(await saveFirstMarks(waiting, session.user.id)) : new Set<string>();
  const marked = waiting.filter((m) => saved.has(m.submission.id));
  if (marked.length === 0) return { ok: false, error: "Someone has already marked those answers. Change them under Recently marked." };

  const got = marked.reduce((n, m) => n + m.mark.points, 0);
  const of = marked.reduce((n, m) => n + m.submission.question.points, 0);
  const what = `${student.name}'s ${marked.length} answer${marked.length === 1 ? "" : "s"}`;
  await logActivity(
    session,
    got > 0 ? "grading.approve" : "grading.reject",
    `Marked ${what} on paper in "${marked[0].submission.question.questionSet.title}" (${got}/${of})`,
    studentId
  );

  revalidateMarks();
  const late = parsed.data.length - marked.length;
  return {
    ok: true,
    submissionId: marked[0].submission.id,
    submissionIds: marked.map((m) => m.submission.id),
    message: `Marked ${what} ${got}/${of}.${late > 0 ? ` ${late} had already been marked by someone else.` : ""}`,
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
  if (!mark) return { ok: false, error: "Choose the marks first." };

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
      // The teacher's mark now, whoever gave the first one.
      autoMarked: false,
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
 *
 * The marks and comment are kept for the marking form, so nothing has to be
 * written twice. `form` is what the form held when Undo was pressed inside
 * one, which may have changes that were never saved.
 */
export async function undoReview(submissionId: string, form?: FormData): Promise<MarkResult> {
  const session = await requireStaff();

  const submission = await findMarkable(submissionId, session);
  if (!submission) return { ok: false, error: "That answer could not be found." };
  if (submission.status !== "APPROVED" && submission.status !== "REJECTED") {
    return { ok: false, error: "That answer is not marked." };
  }

  const typed = form instanceof FormData && form.has("comment") ? form : null;
  const undone: UndoneMark = {
    points: (typed && readMark(typed, submission.question.points)?.points) ?? submission.pointsAwarded,
    comment: typed ? cleanComment(String(typed.get("comment") ?? "")) : (submission.teacherComment ?? ""),
  };

  if ((await sendBack([{ submission, undone }])) === 0) return { ok: false, error: "That answer is not marked." };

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
    message: `Undone. ${submission.student.name}'s answer is back in the pending list, with its mark${undone.comment ? " and comment" : ""} still filled in.`,
  };
}

/** Undoes the marks one press of Marked gave to a whole question. */
export async function undoPhotoReview(submissionIds: string[]): Promise<MarkResult> {
  const session = await requireStaff();
  const ids = z.array(z.string()).min(1).max(50).safeParse(submissionIds);
  if (!ids.success) return { ok: false, error: "Those answers could not be found." };

  const marked = (await findAllMarkable(ids.data, session)).filter((s) => s.status === "APPROVED" || s.status === "REJECTED");
  const count = await sendBack(
    marked.map((submission) => ({
      submission,
      undone: { points: submission.pointsAwarded, comment: submission.teacherComment ?? "" },
    }))
  );
  if (count === 0) return { ok: false, error: "Those answers are not marked." };

  const what = `${marked[0].student.name}'s ${count} answer${count === 1 ? "" : "s"}`;
  await logActivity(
    session,
    "grading.undo",
    `Undid the marks on ${what} in "${marked[0].question.questionSet.title}"; back in Pending review`,
    marked[0].studentId
  );

  revalidateMarks();
  return {
    ok: true,
    submissionId: marked[0].id,
    message: `Undone. ${what} ${count === 1 ? "is" : "are"} back in the pending list, with the marks and comments still filled in.`,
  };
}

/** Puts marked answers back in the pending pile. Returns how many went. */
async function sendBack(
  answers: { submission: { id: string; autoMarked: boolean }; undone: UndoneMark }[]
): Promise<number> {
  if (answers.length === 0) return 0;
  const updated = await prisma.$transaction([
    ...answers.map(({ submission, undone }) =>
      prisma.submission.updateMany({
        where: { id: submission.id, status: { in: ["APPROVED", "REJECTED"] } },
        data: {
          status: "PENDING",
          pointsAwarded: 0,
          reviewedAt: null,
          reviewerId: null,
          teacherComment: null,
          undoneMark: JSON.stringify(undone),
          markUnseen: false,
          autoMarked: false,
          // A mark of Claude's that a teacher undid is theirs to give, not
          // something for the button to mark the same way again.
          ...(submission.autoMarked
            ? { autoNote: JSON.stringify({ why: "You undid Claude's mark." } satisfies AutoNote) }
            : {}),
        },
      })
    ),
    // Back to waiting for a mark, so the working is kept until it gets one.
    prisma.submissionPhoto.updateMany({
      where: { submissionId: { in: answers.map((a) => a.submission.id) } },
      data: { deleteAfter: null },
    }),
  ]);
  return updated.slice(0, answers.length).reduce((n, u) => n + (u.count > 0 ? 1 : 0), 0);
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
