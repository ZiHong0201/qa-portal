"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { LinkIcon } from "@/components/nav-drawer";
import { useUiLang } from "@/components/ui-language";
import { shellText } from "@/lib/text/shell";
import { isCurrentPage, type NavTone, type StudentNavGroup, type StudentNavItem } from "@/lib/student-nav";

// The student's navigation in the style of a super-app: a slim bar with three
// menus that open into coloured tiles on a computer, and a row of tabs along
// the bottom of a phone. Staff and parents keep the plain bar in nav.tsx.

const TONES: Record<NavTone, string> = {
  learn: "bg-sky-100 text-sky-700",
  explore: "bg-emerald-100 text-emerald-700",
  reward: "bg-amber-100 text-amber-700",
  compete: "bg-violet-100 text-violet-700",
  me: "bg-rose-100 text-rose-700",
};

/** A page's icon on its coloured square, as the menus and the home grid draw it. */
export function NavTileIcon({ item, size = "md" }: { item: Pick<StudentNavItem, "page" | "tone">; size?: "md" | "lg" }) {
  const box = size === "lg" ? "h-12 w-12 rounded-2xl" : "h-10 w-10 rounded-xl";
  return (
    <span className={`flex shrink-0 items-center justify-center ${box} ${TONES[item.tone]}`}>
      <LinkIcon href={item.page} size={size === "lg" ? 24 : 20} />
    </span>
  );
}

/**
 * Desktop: Home and the three menus. One menu open at a time; it closes on a
 * click outside, Escape, or moving to another page.
 */
export function StudentMenus({
  homeHref,
  groups,
  logOut,
}: {
  homeHref: string;
  groups: StudentNavGroup[];
  /** The log-out form: a server action, so rendered on the server and passed in. */
  logOut: React.ReactNode;
}) {
  const t = shellText[useUiLang()];
  const pathname = usePathname();
  const [open, setOpen] = useState<StudentNavGroup["key"] | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  // Close when the page changes; compared during render, as the drawer does,
  // because this bar lives in the layout and survives the navigation.
  const [lastPathname, setLastPathname] = useState(pathname);
  if (pathname !== lastPathname) {
    setLastPathname(pathname);
    setOpen(null);
  }

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
    };
    document.addEventListener("mousedown", onClick);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const homeActive = pathname === homeHref;
  const tab = (active: boolean, isOpen = false) =>
    `flex items-center gap-1 rounded-full px-2.5 py-1.5 text-sm lg:px-3 font-medium whitespace-nowrap transition-colors ${
      active || isOpen ? "bg-sky-50 text-sky-800" : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
    }`;

  return (
    <div ref={ref} className="relative hidden items-center gap-1 md:flex">
      <Link href={homeHref} className={tab(homeActive)} aria-current={homeActive ? "page" : undefined}>
        {t.home}
      </Link>
      {groups.map((group) => {
        const isOpen = open === group.key;
        const active = group.items.some((i) => isCurrentPage(pathname, i.href, i.page));
        return (
          <div key={group.key} className="relative">
            <button
              type="button"
              aria-expanded={isOpen}
              aria-haspopup="true"
              onClick={() => setOpen(isOpen ? null : group.key)}
              className={tab(active, isOpen)}
            >
              {group.label}
              <svg
                viewBox="0 0 24 24"
                width={14}
                height={14}
                fill="none"
                stroke="currentColor"
                strokeWidth={2.2}
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className={`transition-transform ${isOpen ? "rotate-180" : ""}`}
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
              {active && <span className="sr-only">(current)</span>}
            </button>

            {isOpen && (
              <div className="animate-fade-in absolute top-full left-0 z-40 mt-2 w-[26rem] rounded-2xl border border-slate-200 bg-white p-2 shadow-xl">
                <div className="grid grid-cols-2 gap-1">
                  {group.items.map((item) => {
                    const current = isCurrentPage(pathname, item.href, item.page);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        aria-current={current ? "page" : undefined}
                        className={`flex items-center gap-3 rounded-xl p-2.5 transition-colors ${
                          current ? "bg-sky-50" : "hover:bg-slate-50"
                        }`}
                      >
                        <NavTileIcon item={item} />
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold text-slate-800">{item.label}</span>
                          <span className="block truncate text-xs text-slate-500">{item.hint}</span>
                        </span>
                      </Link>
                    );
                  })}
                </div>
                {group.key === "me" && <div className="mt-1 border-t border-slate-100 p-2">{logOut}</div>}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** The streak and points chips on the right of the bar. */
export function StreakChip({ days }: { days: number }) {
  const t = shellText[useUiLang()];
  if (days <= 0) return null;
  return (
    <span
      title={t.streakShort(days)}
      className="inline-flex items-center gap-1 rounded-full bg-orange-50 px-2.5 py-1 text-sm font-semibold whitespace-nowrap text-orange-700 ring-1 ring-orange-100"
    >
      <span aria-hidden>🔥</span>
      {/* Just the number on a tablet, where the bar is short of room. */}
      <span className="hidden lg:inline">{t.streakDays(days)}</span>
      <span className="lg:hidden">{days}</span>
    </span>
  );
}

/**
 * Phone: the five most-used pages as tabs along the bottom, in reach of a
 * thumb. Everything else is on the home page's tile grid and in the menu.
 */
export function StudentBottomTabs({ tabs }: { tabs: { href: string; page: string; label: string }[] }) {
  const pathname = usePathname();
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white md:hidden"
      // Clear of an iPhone's home bar. Inline rather than a Tailwind class:
      // the arbitrary-value class tripped the CSS build.
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      aria-label="Main"
    >
      <div className="mx-auto grid max-w-md grid-cols-5">
        {tabs.map((tab) => {
          const active = isCurrentPage(pathname, tab.href, tab.page);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={`flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${
                active ? "text-sky-700" : "text-slate-500"
              }`}
            >
              <span className={`rounded-full px-3 py-0.5 ${active ? "bg-sky-100" : ""}`}>
                <LinkIcon href={tab.page} size={22} />
              </span>
              <span className="max-w-full truncate px-1">{tab.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
