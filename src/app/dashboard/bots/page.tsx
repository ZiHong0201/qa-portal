import Link from "next/link";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { dayKey } from "@/lib/check-in";
import { getUiLang } from "@/lib/i18n.server";
import { viewerBase } from "@/lib/front-door.server";
import { botText } from "@/lib/text/bots";
import { BOT_DAILY_MARK_CAP, BOT_MARKS_PER_CORRECT, quizBotsFor } from "@/lib/quiz-bots";

export default async function QuizBotsPage() {
  const [session, lang, base] = await Promise.all([auth(), getUiLang(), viewerBase()]);
  const t = botText[lang];
  const studentId = session!.user.id;

  const [student, today] = await Promise.all([
    prisma.user.findUnique({
      where: { id: studentId },
      select: { grade: true, subjects: { select: { subject: true } } },
    }),
    prisma.botQuestion.groupBy({
      by: ["bot"],
      where: { studentId, day: dayKey(), chosenIndex: { not: null } },
      _count: { _all: true },
      _sum: { pointsAwarded: true },
    }),
  ]);
  const bots = quizBotsFor(student?.subjects.map((s) => s.subject) ?? [], student?.grade);
  const marksToday = today.reduce((n, r) => n + (r._sum.pointsAwarded ?? 0), 0);
  const answered = new Map(today.map((r) => [r.bot, r._count._all]));

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-sky-950">{t.title}</h1>
        <p className="mt-1 max-w-2xl text-sm text-gray-600">{t.intro(BOT_MARKS_PER_CORRECT, BOT_DAILY_MARK_CAP)}</p>
        {bots.length > 0 && (
          <p className="mt-2 inline-block rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
            {t.marksToday(marksToday, BOT_DAILY_MARK_CAP)}
          </p>
        )}
      </div>

      {bots.length === 0 ? (
        <p className="rounded-2xl border border-sky-100 bg-white p-6 text-gray-600">{t.noBots}</p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {bots.map((bot) => {
            const done = answered.get(bot.slug) ?? 0;
            return (
              <Link
                key={bot.slug}
                href={`${base}/dashboard/bots/${bot.slug}`}
                className="group flex items-center gap-4 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md"
              >
                <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-100 to-indigo-100 text-4xl">
                  {bot.emoji}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-lg font-bold text-sky-950">{bot.name}</span>
                  <span className="block text-sm text-gray-600">{t.blurb(bot.subject)}</span>
                  <span className="mt-1 block text-xs text-gray-500">{t.answeredToday(done)}</span>
                </span>
                <span className="shrink-0 font-semibold text-sky-700 group-hover:underline">
                  {done > 0 ? t.continueQuiz : t.startQuiz}
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
