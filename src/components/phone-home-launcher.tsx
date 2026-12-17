import Link from "next/link";
import { NavTileIcon } from "@/components/student-nav";
import type { StudentNavGroup } from "@/lib/student-nav";
import { shellText } from "@/lib/text/shell";
import type { UiLang } from "@/lib/i18n";

/**
 * The top of a student's home page on a phone, the way a super-app opens: a
 * wallet card with their points and streak, then every page as a tile.
 * Hidden from md up, where the bar's menus do this job.
 */
export function PhoneHomeLauncher({
  lang,
  base,
  balance,
  streak,
  groups,
}: {
  lang: UiLang;
  base: string;
  balance: number;
  streak: number;
  groups: StudentNavGroup[];
}) {
  const t = shellText[lang];
  // The password page is in the menu; the grid keeps to things to do.
  const tiles = groups.flatMap((g) => g.items).filter((i) => i.page !== "/account");

  return (
    <section className="flex flex-col gap-4 md:hidden">
      <div data-tour="wallet" className="rounded-2xl bg-gradient-to-br from-sky-600 to-indigo-600 p-4 text-white shadow-sm">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs text-sky-100">{t.yourPoints}</p>
            <p className="text-3xl font-bold tracking-tight">{balance.toLocaleString()}</p>
          </div>
          {streak > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-xs font-semibold ring-1 ring-white/25">
              <span aria-hidden>🔥</span>
              {t.streakDays(streak)}
            </span>
          )}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Link
            href={`${base}/dashboard/catalogue`}
            className="rounded-xl bg-white/15 py-2 text-center text-sm font-semibold ring-1 ring-white/25 active:scale-[0.98]"
          >
            🎁 {t.redeem}
          </Link>
          <Link
            href={`${base}/dashboard/leaderboard`}
            className="rounded-xl bg-white/15 py-2 text-center text-sm font-semibold ring-1 ring-white/25 active:scale-[0.98]"
          >
            🏆 {t.ranking}
          </Link>
        </div>
      </div>

      <div data-tour="launcher-tiles" className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
        <h2 className="sr-only">{t.everything}</h2>
        <div className="grid grid-cols-4 gap-x-2 gap-y-4">
          {tiles.map((item) => (
            <Link key={item.href} href={item.href} className="flex flex-col items-center gap-1.5 text-center active:scale-95">
              <NavTileIcon item={item} size="lg" />
              <span className="line-clamp-2 text-[11px] leading-tight font-medium text-slate-700">{item.label}</span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
