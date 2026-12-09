import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { getUiLang } from "@/lib/i18n.server";
import { dateLocale } from "@/lib/i18n";
import { parentText } from "@/lib/text/parent";
import { getChildProgress, isChildOf } from "@/lib/parent-view.server";
import { AccountNotices, ChildStats, StatusBadge } from "../../child-parts";

/**
 * One child's progress in full. Anyone not this child's parent gets the same
 * 404 as a child that does not exist.
 */
export default async function ParentChildPage({ params }: PageProps<"/parent/children/[id]">) {
  const { id } = await params;
  const [session, lang] = await Promise.all([auth(), getUiLang()]);
  if (!session || !(await isChildOf(session.user.id, id))) notFound();
  const child = await getChildProgress(id);
  if (!child) notFound();
  const t = parentText[lang];
  const when = (d: Date) =>
    d.toLocaleString(dateLocale(lang), {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Kuala_Lumpur",
    });

  return (
    <div className="flex flex-col gap-6">
      <Link href="/parent" className="text-sm text-sky-700 hover:underline">
        &larr; {t.allChildren}
      </Link>
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold text-sky-950">{child.name}</h1>
          <StatusBadge child={child} t={t} />
        </div>
        <p className="text-sm text-gray-500">
          {[child.grade ?? t.noGrade, child.centre, child.subjects.map((s) => s.subject).join(", ")]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>

      <AccountNotices child={child} t={t} lang={lang} />
      <ChildStats child={child} t={t} lang={lang} />
      {child.awaitingMarking > 0 && <p className="-mt-3 text-sm text-gray-500">{t.awaiting(child.awaitingMarking)}</p>}
      <p className="-mt-3 text-sm text-gray-500">{t.longest(child.longestStreak)}</p>

      <section>
        <h2 className="mb-3 text-lg font-bold text-sky-950">{t.bySubject}</h2>
        {child.subjects.length === 0 ? (
          <p className="text-sm text-gray-500">{t.noSubjects}</p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {child.subjects.map((s) => {
              const pct = s.questions > 0 ? Math.round((s.answered / s.questions) * 100) : 0;
              return (
                <div key={s.subject} className="rounded-2xl border border-sky-100 bg-white p-4">
                  <p className="font-bold text-sky-900">{s.subject}</p>
                  {s.setCount === 0 ? (
                    <p className="mt-1 text-sm text-gray-500">{t.noSets}</p>
                  ) : (
                    <>
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-gray-100">
                        <div className="h-full rounded-full bg-sky-500" style={{ width: `${pct}%` }} />
                      </div>
                      <p className="mt-2 text-sm text-gray-600">{t.setsOf(s.setsComplete, s.setCount)}</p>
                      <p className="text-xs text-gray-500">{t.questionsOf(s.answered, s.questions)}</p>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-lg font-bold text-sky-950">{t.recent}</h2>
        {child.recent.length === 0 ? (
          <p className="text-sm text-gray-500">{t.noAnswers}</p>
        ) : (
          <ul className="divide-y divide-gray-100 rounded-2xl border border-sky-100 bg-white">
            {child.recent.map((a, i) => (
              <li key={i} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                <div className="min-w-0">
                  <p className="font-medium text-gray-900">{a.setTitle}</p>
                  <p className="text-xs text-gray-500">
                    {a.subject} · {when(a.at)}
                  </p>
                </div>
                <div className="text-right">
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                      a.status === "PENDING"
                        ? "bg-gray-100 text-gray-700"
                        : a.status === "CORRECT" || a.status === "APPROVED"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-rose-100 text-rose-800"
                    }`}
                  >
                    {t.status[a.status]}
                  </span>
                  {a.status !== "PENDING" && (
                    <p className="mt-0.5 text-xs text-gray-500">{t.marks(a.pointsAwarded, a.points)}</p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
