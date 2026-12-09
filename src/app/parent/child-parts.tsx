import { dateLocale, type UiLang } from "@/lib/i18n";
import { parentText } from "@/lib/text/parent";
import type { ChildProgress } from "@/lib/parent-view.server";

// The pieces both parent pages draw a child with.

type T = (typeof parentText)["en"];

export function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-2xl border border-sky-100 bg-white p-3">
      <p className="text-xs font-medium text-gray-500">{label}</p>
      <p className="mt-0.5 text-xl font-bold text-sky-900">{value}</p>
      {note && <p className="mt-0.5 text-xs text-gray-500">{note}</p>}
    </div>
  );
}

export function ChildStats({ child, t, lang }: { child: ChildProgress; t: T; lang: UiLang }) {
  const n = (v: number) => v.toLocaleString(dateLocale(lang));
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <Stat label={t.setsFinished} value={`${n(child.setsComplete)} / ${n(child.setCount)}`} />
      <Stat label={t.marksEarned} value={n(child.marksEarned)} note={t.pointsNote(n(child.pointsBalance))} />
      <Stat
        label={t.accuracy}
        value={child.accuracy === null ? "—" : `${child.accuracy}%`}
        note={child.marked > 0 ? t.accuracyNote(child.marked) : undefined}
      />
      <Stat label={t.streak} value={t.days(child.currentStreak)} note={t.thisWeek(child.daysThisWeek)} />
    </div>
  );
}

/** The badges and notices about the account itself: not verified, suspended. */
export function AccountNotices({ child, t, lang }: { child: ChildProgress; t: T; lang: UiLang }) {
  return (
    <>
      {!child.verified && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          {t.notVerifiedHelp(child.name)}
        </p>
      )}
      {child.suspension && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-900">
          <p className="font-semibold">
            {t.suspendedHelp(
              child.suspension.since.toLocaleDateString(dateLocale(lang), {
                day: "numeric",
                month: "long",
                year: "numeric",
                timeZone: "Asia/Kuala_Lumpur",
              })
            )}
          </p>
          {child.suspension.reason && (
            <p className="mt-1">
              {t.reason}: {child.suspension.reason}
            </p>
          )}
        </div>
      )}
    </>
  );
}

export function StatusBadge({ child, t }: { child: ChildProgress; t: T }) {
  if (child.suspension) {
    return <span className="rounded-full bg-rose-100 px-2 py-0.5 text-xs font-semibold text-rose-800">{t.suspended}</span>;
  }
  if (!child.verified) {
    return (
      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">{t.notVerified}</span>
    );
  }
  return null;
}
