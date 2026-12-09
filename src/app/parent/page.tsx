import Link from "next/link";
import { auth } from "@/auth";
import { getUiLang } from "@/lib/i18n.server";
import { parentText } from "@/lib/text/parent";
import { childIdsOf, getChildProgress } from "@/lib/parent-view.server";
import { AccountNotices, ChildStats, StatusBadge } from "./child-parts";

/** A parent's home: a card for each of their children. */
export default async function ParentHomePage() {
  const [session, lang] = await Promise.all([auth(), getUiLang()]);
  const t = parentText[lang];
  const ids = await childIdsOf(session!.user.id);
  const children = (await Promise.all(ids.map((id) => getChildProgress(id, 0)))).filter((c) => c !== null);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-sky-950">{t.title}</h1>
        <p className="mt-1 text-sm text-gray-500">{t.intro}</p>
      </div>

      {children.length === 0 ? (
        <p className="rounded-2xl border border-sky-100 bg-white p-6 text-gray-600">{t.noChildren}</p>
      ) : (
        children.map((child) => (
          <section key={child.id} className="flex flex-col gap-4 rounded-2xl border border-sky-100 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl font-bold text-sky-950">{child.name}</h2>
                  <StatusBadge child={child} t={t} />
                </div>
                <p className="text-sm text-gray-500">
                  {[child.grade ?? t.noGrade, child.centre].filter(Boolean).join(" · ")}
                </p>
              </div>
              <Link
                href={`/parent/children/${child.id}`}
                className="rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700"
              >
                {t.seeProgress}
              </Link>
            </div>
            <div>
              <p className="mb-1 text-xs font-semibold tracking-wide text-gray-500 uppercase">{t.subjects}</p>
              {child.subjects.length ? (
                <div className="flex flex-wrap gap-2">
                  {child.subjects.map((s) => (
                    <span key={s.subject} className="rounded-full bg-sky-50 px-3 py-1 text-sm text-sky-800">
                      {s.subject}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-gray-500">{t.noSubjects}</p>
              )}
            </div>
            <AccountNotices child={child} t={t} lang={lang} />
            <ChildStats child={child} t={t} lang={lang} />
          </section>
        ))
      )}
    </div>
  );
}
