import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { getUiLang } from "@/lib/i18n.server";
import { dateLocale } from "@/lib/i18n";
import { parentText } from "@/lib/text/parent";
import { getChildProgress, isChildOf } from "@/lib/parent-view.server";
import { AccountNotices, Avatar, Bar, CARD, Stat, WeekStrip } from "../../child-parts";

const RIGHT = new Set(["CORRECT", "APPROVED"]);

/**
 * One child's progress in full: this week, three numbers, each subject, and
 * their latest answers. Anyone not this child's parent gets the same 404 as
 * a child that does not exist.
 */
export default async function ParentChildPage({ params }: PageProps<"/parent/children/[id]">) {
  const { id } = await params;
  const [session, lang] = await Promise.all([auth(), getUiLang()]);
  if (!session || !(await isChildOf(session.user.id, id))) notFound();
  const child = await getChildProgress(id);
  if (!child) notFound();
  const t = parentText[lang];
  const n = (v: number) => v.toLocaleString(dateLocale(lang));
  const when = (d: Date) =>
    d.toLocaleString(dateLocale(lang), {
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
      timeZone: "Asia/Kuala_Lumpur",
    });

  return (
    <div className="flex flex-col gap-5">
      <Link href="/parent" className="inline-flex items-center gap-1 self-start text-sm font-medium text-(--pa-ink) hover:underline">
        <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" aria-hidden>
          <path d="M12.5 4.5L7 10l5.5 5.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        {t.allChildren}
      </Link>

      <div className="flex items-center gap-4">
        <Avatar child={child} size="lg" />
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-gray-900">{child.name}</h1>
          <p className="text-sm text-gray-500">{[child.grade ?? t.noGrade, child.centre].filter(Boolean).join(" · ")}</p>
        </div>
      </div>

      <AccountNotices child={child} t={t} lang={lang} />

      <section className={CARD}>
        <div className="mb-3 flex items-baseline justify-between gap-2">
          <h2 className="font-bold text-gray-900">{t.thisWeek}</h2>
          <span className="text-sm text-gray-500">{t.onPortal(child.daysThisWeek)}</span>
        </div>
        <WeekStrip week={child.week} t={t} />
        <p className="mt-4 text-xs text-gray-500">
          {child.currentStreak > 0 && <>{t.streak(child.currentStreak)} · </>}
          {t.longest(child.longestStreak)}
        </p>
      </section>

      <section className={`${CARD} grid grid-cols-3 gap-3`}>
        <Stat label={t.setsFinished} value={`${n(child.setsComplete)}/${n(child.setCount)}`} />
        <Stat
          label={t.accuracy}
          value={child.accuracy === null ? "—" : `${child.accuracy}%`}
          note={child.accuracy === null ? t.noAccuracy : t.accuracyNote(child.marked)}
        />
        <Stat label={t.marksEarned} value={n(child.marksEarned)} />
        {child.awaitingMarking > 0 && (
          <p className="col-span-3 rounded-xl bg-gray-50 px-3 py-2 text-xs text-gray-600">{t.awaiting(child.awaitingMarking)}</p>
        )}
      </section>

      <section className={CARD}>
        <h2 className="mb-3 font-bold text-gray-900">{t.bySubject}</h2>
        {child.subjects.length === 0 ? (
          <p className="text-sm text-gray-500">{t.noSubjects}</p>
        ) : (
          <ul className="flex flex-col gap-4">
            {child.subjects.map((s) => (
              <li key={s.subject} className="flex flex-col gap-1.5">
                <div className="flex items-baseline justify-between gap-2 text-sm">
                  <span className="font-semibold text-gray-800">{s.subject}</span>
                  <span className="shrink-0 text-gray-500">
                    {s.setCount === 0 ? t.noSets : t.questionsOf(s.answered, s.questions)}
                  </span>
                </div>
                {s.setCount > 0 && <Bar done={s.answered} of={s.questions} />}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={CARD}>
        <h2 className="mb-1 font-bold text-gray-900">{t.recent}</h2>
        {child.recent.length === 0 ? (
          <p className="mt-2 text-sm text-gray-500">{t.noAnswers}</p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {child.recent.map((a, i) => {
              const pending = a.status === "PENDING";
              const right = RIGHT.has(a.status);
              return (
                <li key={i} className="flex items-center gap-3 py-3">
                  <span
                    title={t.status[a.status]}
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                      pending ? "bg-gray-100 text-gray-500" : right ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"
                    }`}
                  >
                    {pending ? "…" : right ? "✓" : "✗"}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-gray-900">{a.setTitle}</p>
                    <p className="truncate text-xs text-gray-500">
                      {a.subject} · {when(a.at)}
                      {pending && <> · {t.status.PENDING}</>}
                    </p>
                  </div>
                  {!pending && <span className="shrink-0 text-sm font-semibold text-gray-700">{t.marks(a.pointsAwarded, a.points)}</span>}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
