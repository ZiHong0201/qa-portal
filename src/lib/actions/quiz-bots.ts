"use server";

import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { dayKey } from "@/lib/check-in";
import { isSuspended, suspendedError } from "@/lib/suspension";
import { getUiLang } from "@/lib/i18n.server";
import { botText } from "@/lib/text/bots";
import {
  BOT_DAILY_MARK_CAP,
  BOT_DAILY_QUESTION_LIMIT,
  BOT_MARKS_PER_CORRECT,
  botLanguage,
  botOpenToGrade,
  quizBotBySlug,
  type BotQuestionView,
  type QuizBot,
} from "@/lib/quiz-bots";
import {
  botMarksToday,
  questionView,
  QuizBotUnavailableError,
  writeBotQuestions,
} from "@/lib/quiz-bots.server";
import { chapterFor } from "@/lib/syllabus";

/** The signed-in student, if they may use this bot; otherwise the error to show. */
async function botStudent(
  slug: string
): Promise<{ studentId: string; grade: string; questionLanguage: string | null; bot: QuizBot } | { error: string }> {
  const [session, lang] = await Promise.all([auth(), getUiLang()]);
  const t = botText[lang];
  if (!session || session.user.role !== "STUDENT") return { error: t.studentsOnly };
  const studentId = session.user.id;
  if (await isSuspended(studentId)) return { error: suspendedError(lang) };

  const bot = quizBotBySlug(slug);
  if (!bot) return { error: t.notYourBot };
  const student = await prisma.user.findFirst({
    where: { id: studentId, subjects: { some: { subject: bot.subject } } },
    select: { grade: true, questionLanguage: true },
  });
  if (!student?.grade || !botOpenToGrade(bot, student.grade)) return { error: t.notYourBot };
  return { studentId, grade: student.grade, questionLanguage: student.questionLanguage, bot };
}

export type NextQuestionResult = { error?: string; question?: BotQuestionView; limitReached?: boolean };

/**
 * The question waiting for this student on this bot and chapter (null: the
 * mixed quiz) - asking Claude to write a new batch when none is left, unless
 * today's limit is used up. A chapter the student's grade may not revise is
 * refused rather than quietly swapped for the mixed quiz.
 */
export async function nextBotQuestion(
  slug: string,
  chapterKey: string | null,
  requestedLanguage: string | null
): Promise<NextQuestionResult> {
  const who = await botStudent(slug);
  if ("error" in who) return who;
  const { studentId, bot } = who;
  const t = botText[await getUiLang()];
  const chapter = chapterFor(bot.subject, who.grade, chapterKey);
  if (chapterKey && !chapter) return { error: t.chapterNotAllowed };
  const language = botLanguage(requestedLanguage, who.questionLanguage);
  const day = dayKey();

  const waiting = () =>
    prisma.botQuestion.findFirst({
      where: { studentId, bot: bot.slug, day, chapter: chapter?.key ?? null, language, chosenIndex: null },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    });

  const pending = await waiting();
  if (pending) return { question: questionView(pending) };

  const written = await prisma.botQuestion.count({ where: { studentId, bot: bot.slug, day } });
  if (written >= BOT_DAILY_QUESTION_LIMIT) return { limitReached: true };

  try {
    await writeBotQuestions(studentId, bot, chapter, language);
  } catch (err) {
    if (err instanceof QuizBotUnavailableError) return { error: t.botBusy(bot.name) };
    throw err;
  }
  const fresh = await waiting();
  return fresh ? { question: questionView(fresh) } : { error: t.botBusy(bot.name) };
}

export type BotAnswerResult = {
  error?: string;
  correct?: boolean;
  correctIndex?: number;
  explanation?: string;
  pointsAwarded?: number;
  marksToday?: number;
};

/** Marks one answer. The right answer is only revealed here, once given. */
export async function answerBotQuestion(questionId: string, chosenIndex: number): Promise<BotAnswerResult> {
  const question = await prisma.botQuestion.findUnique({ where: { id: questionId } });
  if (!question) return { error: botText[await getUiLang()].questionGone };
  const who = await botStudent(question.bot);
  if ("error" in who) return who;
  const t = botText[await getUiLang()];
  if (question.studentId !== who.studentId) return { error: t.questionGone };
  if (!Number.isInteger(chosenIndex) || chosenIndex < 0 || chosenIndex > 3) return { error: t.questionGone };
  if (question.chosenIndex !== null) return { error: t.alreadyAnswered };

  const correct = chosenIndex === question.correctIndex;
  // The chat only ever shows today's questions, so a question's day is the
  // day it is answered on too, and the cap counts by it.
  if (question.day !== dayKey()) return { error: t.questionGone };
  const marksBefore = await botMarksToday(who.studentId);
  const points = correct && marksBefore < BOT_DAILY_MARK_CAP ? BOT_MARKS_PER_CORRECT : 0;

  // Conditional on still being unanswered, so a double tap marks it once.
  const updated = await prisma.botQuestion.updateMany({
    where: { id: questionId, chosenIndex: null },
    data: { chosenIndex, correct, pointsAwarded: points, answeredAt: new Date() },
  });
  if (updated.count === 0) return { error: t.alreadyAnswered };

  return {
    correct,
    correctIndex: question.correctIndex,
    explanation: question.explanation,
    pointsAwarded: points,
    marksToday: marksBefore + points,
  };
}
