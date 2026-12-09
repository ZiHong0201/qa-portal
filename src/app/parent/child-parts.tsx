import { dateLocale, type UiLang } from "@/lib/i18n";
import { parentText } from "@/lib/text/parent";
import type { ChildProgress, WeekDay } from "@/lib/parent-view.server";

// The pieces both parent pages draw a child with. Colours come from the
// layout's --pa (accent), --pa-soft and --pa-ink, in the centre's brand.

type T = (typeof parentText)["en"];

// Each child keeps one colour wherever they appear, picked from their id so it
// never changes, and so brothers and sisters are told apart at a glance.
const AVATAR_COLOURS = [
  "bg-sky-100 text-sky-700",
  "bg-violet-100 text-violet-700",
  "bg-amber-100 text-amber-800",
  "bg-emerald-100 text-emerald-700",
  "bg-rose-100 text-rose-700",
  "bg-teal-100 text-teal-700",
];

function colourFor(id: string) {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return AVATAR_COLOURS[h % AVATAR_COLOURS.length];
}

export function Avatar({ child, size = "md" }: { child: Pick<ChildProgress, "id" | "name">; size?: "md" | "lg" }) {
  const initial = child.name.trim().charAt(0).toUpperCase() || "?";
  const box = size === "lg" ? "h-16 w-16 rounded-2xl text-2xl" : "h-12 w-12 rounded-2xl text-lg";
  return (
    <span className={`flex shrink-0 items-center justify-center font-bold ${box} ${colourFor(child.id)}`} aria-hidden>
      {initial}
    </span>
  );
}

/** "Form 2 · Mathematics, Science": who the child is, in one line. */
export function childLine(child: ChildProgress, t: T) {
  const subjects = child.subjects.map((s) => s.subject).join(", ");
  return [child.grade ?? t.noGrade, subjects].filter(Boolean).join(" · ");
}

/** Monday to Sunday, the days they were on the portal filled in. */
export function WeekStrip({ week, t }: { week: WeekDay[]; t: T }) {
  return (
    <ol className="grid grid-cols-7 gap-1.5" aria-label={t.thisWeek}>
      {week.map((d, i) => (
        <li key={d.day} className="flex flex-col items-center gap-1">
          <span className={`text-[11px] font-medium ${d.today ? "text-(--pa-ink)" : "text-gray-400"}`}>
            {t.weekLetters[i]}
          </span>
          <span
            title={d.day}
            className={`flex h-7 w-7 items-center justify-center rounded-full text-xs ${
              d.checkedIn
                ? "bg-(--pa) text-white"
                : d.future
                  ? "border border-dashed border-gray-200"
                  : "bg-gray-100"
            } ${d.today ? "ring-2 ring-(--pa) ring-offset-2" : ""}`}
          >
            {d.checkedIn && (
              <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" aria-hidden>
                <path d="M3.5 8.5l3 3 6-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** A short line under the name when the account itself needs attention. */
export function StatusLine({ child, t }: { child: ChildProgress; t: T }) {
  if (child.suspension) {
    return <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm font-medium text-rose-800">{t.suspendedShort}</p>;
  }
  if (!child.verified) {
    return <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm font-medium text-amber-900">{t.notVerifiedShort}</p>;
  }
  return null;
}

/** The notices about the account itself, in full: not verified, suspended. */
export function AccountNotices({ child, t, lang }: { child: ChildProgress; t: T; lang: UiLang }) {
  return (
    <>
      {!child.verified && (
        <p className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {t.notVerifiedHelp(child.name)}
        </p>
      )}
      {child.suspension && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900">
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

export function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="min-w-0">
      <p className="text-xs font-medium text-gray-500">{label}</p>
      <p className="mt-0.5 text-xl font-bold text-(--pa-ink)">{value}</p>
      {note && <p className="mt-0.5 text-xs text-gray-500">{note}</p>}
    </div>
  );
}

/** A thin progress bar in the accent colour. */
export function Bar({ done, of }: { done: number; of: number }) {
  const pct = of > 0 ? Math.round((done / of) * 100) : 0;
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-gray-100">
      <div className="h-full rounded-full bg-(--pa)" style={{ width: `${pct}%` }} />
    </div>
  );
}

export const CARD = "rounded-3xl bg-white p-5 shadow-sm ring-1 ring-black/5";
