import Link from "next/link";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getUiLang } from "@/lib/i18n.server";
import { dateLocale } from "@/lib/i18n";
import { liveText } from "@/lib/text/live";

/** How many past games the page lists. */
const SHOWN = 100;

/**
 * The student's live quiz results: every game they joined logged in, kept
 * after the game itself has been deleted. Also the way in to a game for
 * someone already in the portal.
 */
export default async function LiveResultsPage() {
  const [session, lang] = await Promise.all([auth(), getUiLang()]);
  const t = liveText[lang];
  const num = (n: number) => n.toLocaleString(dateLocale(lang));

  const results = await prisma.liveResult.findMany({
    where: { studentId: session!.user.id },
    orderBy: { playedAt: "desc" },
    take: SHOWN,
  });

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="mb-1 text-2xl font-bold text-sky-950">{t.myTitle}</h1>
          <p className="text-sm text-gray-500">{t.myIntro}</p>
        </div>
        <Link
          href="/play"
          className="rounded-xl bg-sky-600 px-4 py-2.5 font-semibold text-white shadow-sm hover:bg-sky-700"
        >
          {t.joinOne}
        </Link>
      </div>

      {results.length === 0 && (
        <p className="rounded-xl border border-sky-100 bg-white p-6 text-center text-gray-500">{t.myNone}</p>
      )}

      <ul className="flex flex-col gap-3">
        {results.map((r) => (
          <li
            key={r.id}
            className="flex items-center gap-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm"
          >
            <span className="text-3xl" aria-hidden>
              {r.rank === 1 ? "🏆" : r.rank === 2 ? "🥈" : r.rank === 3 ? "🥉" : "⭐"}
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-sky-950">{r.title}</p>
              <p className="mt-0.5 text-sm text-gray-600">
                {t.placeOf(r.rank, r.players)} · {t.correctOf(r.correct, r.total)}
              </p>
              <p className="mt-0.5 text-xs text-gray-400">
                {r.playedAt.toLocaleDateString(dateLocale(lang), {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                  timeZone: "Asia/Kuala_Lumpur",
                })}
              </p>
            </div>
            <p className="shrink-0 text-right">
              <span className="block text-lg font-bold text-sky-700 tabular-nums">{num(r.score)}</span>
              <span className="text-xs text-gray-400">{t.score}</span>
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
