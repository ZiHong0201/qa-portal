import Link from "next/link";
import { auth } from "@/auth";
import { getUiLang } from "@/lib/i18n.server";
import { dateLocale } from "@/lib/i18n";
import { parentText } from "@/lib/text/parent";
import { childIdsOf, getChildProgress } from "@/lib/parent-view.server";
import { Avatar, Bar, CARD, Stat, StatusLine, WeekStrip, childLine } from "./child-parts";

/**
 * A parent's home: a greeting, then one card per child with the few things
 * worth a glance - this week's days on the portal, sets finished, accuracy.
 * The whole card opens the child's page, where the rest is.
 */
export default async function ParentHomePage() {
  const [session, lang] = await Promise.all([auth(), getUiLang()]);
  const t = parentText[lang];
  const n = (v: number) => v.toLocaleString(dateLocale(lang));
  const ids = await childIdsOf(session!.user.id);
  const children = (await Promise.all(ids.map((id) => getChildProgress(id, 0)))).filter((c) => c !== null);

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-bold text-(--pa-ink)">{t.hello(session?.user.name ?? "")}</h1>
        <p className="mt-1 text-sm text-gray-500">{children.length ? t.homeIntro : t.noChildren}</p>
      </div>

      {children.map((child) => {
        const active = child.verified && !child.suspension;
        return (
          <Link
            key={child.id}
            href={`/parent/children/${child.id}`}
            className={`${CARD} group flex flex-col gap-4 transition-all hover:shadow-md active:scale-[0.99]`}
          >
            <div className="flex items-center gap-3">
              <Avatar child={child} />
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-lg font-bold text-gray-900">{child.name}</h2>
                <p className="truncate text-sm text-gray-500">{childLine(child, t)}</p>
              </div>
              <svg
                viewBox="0 0 20 20"
                className="h-5 w-5 shrink-0 text-gray-300 transition-transform group-hover:translate-x-0.5"
                fill="none"
                aria-hidden
              >
                <path d="M7.5 4.5l5.5 5.5-5.5 5.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>

            <StatusLine child={child} t={t} />

            {active && (
              <>
                <div>
                  <div className="mb-2 flex items-baseline justify-between gap-2 text-xs">
                    <span className="font-semibold text-gray-700">{t.thisWeek}</span>
                    <span className="text-gray-500">
                      {child.currentStreak > 1 ? t.streak(child.currentStreak) : t.onPortal(child.daysThisWeek)}
                    </span>
                  </div>
                  <WeekStrip week={child.week} t={t} />
                </div>
                <div className="grid grid-cols-2 gap-4 border-t border-gray-100 pt-4">
                  <div className="flex flex-col gap-2">
                    <Stat label={t.setsFinished} value={`${n(child.setsComplete)} / ${n(child.setCount)}`} />
                    <Bar done={child.setsComplete} of={child.setCount} />
                  </div>
                  <Stat
                    label={t.accuracy}
                    value={child.accuracy === null ? "—" : `${child.accuracy}%`}
                    note={child.accuracy === null ? t.noAccuracy : t.accuracyNote(child.marked)}
                  />
                </div>
              </>
            )}
          </Link>
        );
      })}
    </div>
  );
}
