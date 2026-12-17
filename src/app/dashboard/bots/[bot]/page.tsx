import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getUiLang } from "@/lib/i18n.server";
import { viewerBase } from "@/lib/front-door.server";
import { botText } from "@/lib/text/bots";
import { botOpenToGrade, quizBotBySlug } from "@/lib/quiz-bots";
import { bankChapters, getBotDayState } from "@/lib/quiz-bots.server";
import { chapterFor, chapterOptions } from "@/lib/syllabus";
import { BotChat } from "./bot-chat";

export default async function QuizBotChatPage({
  params,
  searchParams,
}: {
  params: Promise<{ bot: string }>;
  searchParams: Promise<{ chapter?: string | string[] }>;
}) {
  const [{ bot: slug }, query, session, lang, base] = await Promise.all([
    params,
    searchParams,
    auth(),
    getUiLang(),
    viewerBase(),
  ]);
  const t = botText[lang];
  const studentId = session!.user.id;

  const bot = quizBotBySlug(slug);
  if (!bot) notFound();
  const student = await prisma.user.findFirst({
    where: { id: studentId, subjects: { some: { subject: bot.subject } } },
    select: { grade: true },
  });
  if (!student?.grade || !botOpenToGrade(bot, student.grade)) notFound();

  // A chapter this form may not revise (or a made-up one) falls back to the
  // mixed quiz; the picker then shows what is really being asked.
  const requested = typeof query.chapter === "string" ? query.chapter : null;
  const chapter = chapterFor(bot.subject, student.grade, requested);
  const chapters = chapterOptions(bot.subject, student.grade);
  const [state, readyChapters] = await Promise.all([getBotDayState(studentId, bot, chapter), bankChapters(bot)]);

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <Link href={`${base}/dashboard/bots`} className="text-sm text-sky-700 hover:underline">
        {t.back}
      </Link>
      <BotChat
        // A new chapter is a new conversation: start afresh.
        key={chapter?.key ?? "mixed"}
        bot={{ slug: bot.slug, name: bot.name, subject: bot.subject, emoji: bot.emoji }}
        chapters={chapters}
        readyChapters={readyChapters}
        chapterKey={chapter?.key ?? null}
        initial={state}
      />
    </div>
  );
}
