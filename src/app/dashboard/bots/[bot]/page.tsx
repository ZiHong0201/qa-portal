import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getUiLang } from "@/lib/i18n.server";
import { viewerBase } from "@/lib/front-door.server";
import { botText } from "@/lib/text/bots";
import { quizBotBySlug } from "@/lib/quiz-bots";
import { getBotDayState } from "@/lib/quiz-bots.server";
import { BotChat } from "./bot-chat";

export default async function QuizBotChatPage({ params }: { params: Promise<{ bot: string }> }) {
  const [{ bot: slug }, session, lang, base] = await Promise.all([params, auth(), getUiLang(), viewerBase()]);
  const t = botText[lang];
  const studentId = session!.user.id;

  const bot = quizBotBySlug(slug);
  if (!bot) notFound();
  const enrolled = await prisma.studentSubject.findFirst({
    where: { studentId, subject: bot.subject },
    select: { id: true },
  });
  if (!enrolled) notFound();

  const state = await getBotDayState(studentId, bot);

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <Link href={`${base}/dashboard/bots`} className="text-sm text-sky-700 hover:underline">
        {t.back}
      </Link>
      <BotChat bot={{ slug: bot.slug, name: bot.name, subject: bot.subject, emoji: bot.emoji }} initial={state} />
    </div>
  );
}
