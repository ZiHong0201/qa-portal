"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { CountBadge, LinkIcon } from "@/components/nav-drawer";
import { useUiLang } from "@/components/ui-language";
import { shellText } from "@/lib/text/shell";
import { tourText } from "@/lib/text/tour";
import { START_TOUR_EVENT } from "@/components/intro-tour";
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
export function NavTileIcon({
  item,
  size = "md",
}: {
  item: Pick<StudentNavItem, "page" | "tone" | "badge" | "badgeLabel">;
  size?: "md" | "lg";
}) {
  const box = size === "lg" ? "h-12 w-12 rounded-2xl" : "h-10 w-10 rounded-xl";
  return (
    <span className={`relative flex shrink-0 items-center justify-center ${box} ${TONES[item.tone]}`}>
      <LinkIcon href={item.page} size={size === "lg" ? 24 : 20} />
      <IconBadge count={item.badge} label={item.badgeLabel} className="-top-1.5 -right-1.5" />
    </span>
  );
}

/** The number in a red circle on the corner of an icon; the icon's box is `relative`. */
function IconBadge({ count = 0, label, className }: { count?: number; label?: string; className: string }) {
  if (count <= 0) return null;
  return (
    <span className={`absolute flex ${className}`}>
      <span aria-hidden className="flex">
        <CountBadge count={count} className="ring-2 ring-white" />
      </span>
      <span className="sr-only">{label}</span>
    </span>
  );
}

/** A menu's dropdown: the group's pages as tiles, and log out under the account menu. */
function MenuPanel({
  group,
  pathname,
  className,
  logOut,
  onTour,
}: {
  group: StudentNavGroup;
  pathname: string;
  className: string;
  logOut?: React.ReactNode;
  /** Shows "Take the tour" under the pages, for students who have the tour. */
  onTour?: () => void;
}) {
  const tt = tourText[useUiLang()];
  return (
    <div
      className={`animate-fade-in absolute top-full z-40 mt-2 w-[26rem] rounded-2xl border border-slate-200 bg-white p-2 shadow-xl ${className}`}
    >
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
      {onTour && (
        <button
          type="button"
          onClick={onTour}
          className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium text-sky-700 hover:bg-sky-50"
        >
          <span aria-hidden>🧭</span>
          {tt.takeTour}
        </button>
      )}
      {logOut && <div className="mt-1 border-t border-slate-100 p-2">{logOut}</div>}
    </div>
  );
}

/**
 * Close a menu on a click outside it, Escape, or moving to another page. The
 * page change is compared during render, as the drawer does, because the bar
 * lives in the layout and survives the navigation.
 */
function useDismiss(open: unknown, close: () => void) {
  const pathname = usePathname();
  const ref = useRef<HTMLDivElement>(null);
  const [lastPathname, setLastPathname] = useState(pathname);
  if (pathname !== lastPathname) {
    setLastPathname(pathname);
    close();
  }
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("mousedown", onClick);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, close]);
  return { pathname, ref };
}

/**
 * Desktop: the student's avatar circle at the right of the bar. It opens what
 * was the "Me" menu (feedback, password) with log out at the bottom.
 */
export function AccountMenu({
  name,
  group,
  logOut,
  tour = false,
}: {
  name: string;
  group: StudentNavGroup;
  logOut: React.ReactNode;
  /** Whether this student has the intro tour (components/intro-tour). */
  tour?: boolean;
}) {
  const t = shellText[useUiLang()];
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const { pathname, ref } = useDismiss(open, close);
  const active = group.items.some((i) => isCurrentPage(pathname, i.href, i.page));
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        data-tour="account"
        aria-expanded={open}
        aria-haspopup="true"
        aria-label={t.myAccount}
        title={name || t.myAccount}
        onClick={() => setOpen((o) => !o)}
        className={`flex h-8 w-8 items-center justify-center rounded-full bg-violet-100 text-sm font-semibold text-violet-800 hover:ring-2 hover:ring-violet-200 ${
          open || active ? "ring-2 ring-violet-300" : ""
        }`}
      >
        {(name || "?").trim().charAt(0).toUpperCase()}
      </button>
      {open && (
        <MenuPanel
          group={group}
          pathname={pathname}
          className="right-0"
          logOut={logOut}
          onTour={
            tour
              ? () => {
                  close();
                  window.dispatchEvent(new Event(START_TOUR_EVENT));
                }
              : undefined
          }
        />
      )}
    </div>
  );
}

/**
 * Desktop: Home, the Learn and Rewards menus, and Pet.
 One menu open at a time; it closes on a
 * click outside, Escape, or moving to another page.
 */
export function StudentMenus({
  homeHref,
  groups,
}: {
  homeHref: string;
  groups: StudentNavGroup[];
}) {
  const t = shellText[useUiLang()];
  const [open, setOpen] = useState<StudentNavGroup["key"] | null>(null);
  const close = useCallback(() => setOpen(null), []);
  const { pathname, ref } = useDismiss(open, close);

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
      {groups.filter((g) => g.key !== "me").map((group) => {
        const isOpen = open === group.key;
        const active = group.items.some((i) => isCurrentPage(pathname, i.href, i.page));
        const badged = group.items.find((i) => !!i.badge);
        if (group.key === "pet") {
          return (
            <Link key={group.key} href={group.items[0].href} className={tab(active)} aria-current={active ? "page" : undefined}>
              {group.label}
            </Link>
          );
        }
        return (
          <div key={group.key} className="relative">
            <button
              type="button"
              data-tour={`menu-${group.key}`}
              aria-expanded={isOpen}
              aria-haspopup="true"
              onClick={() => setOpen(isOpen ? null : group.key)}
              className={tab(active, isOpen)}
            >
              {group.label}
              {badged && (
                <span title={badged.badgeLabel} className="flex">
                  <CountBadge count={badged.badge!} />
                </span>
              )}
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

            {isOpen && <MenuPanel group={group} pathname={pathname} className="left-0" />}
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

type BottomTab = { href: string; page: string; label: string; badge?: number; badgeLabel?: string };

/**
 * Phone: the five most-used pages as tabs along the bottom, in reach of a
 * thumb. Everything else is on the home page's tile grid and in the menu.
 */
export function StudentBottomTabs({ tabs }: { tabs: BottomTab[] }) {
  const pathname = usePathname();
  return (
    <nav
      data-tour="bottom-tabs"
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
              <span className={`relative rounded-full px-3 py-0.5 ${active ? "bg-sky-100" : ""}`}>
                <LinkIcon href={tab.page} size={22} />
                <IconBadge count={tab.badge} label={tab.badgeLabel} className="-top-1 left-7" />
              </span>
              <span className="max-w-full truncate px-1">{tab.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

/**
 * Phone: the student's avatar at the right of the bar. Tapping it opens a
 * small card under the bar with their account: name, points, change password
 * and log out. It replaced the side menu, whose pages are all on the bottom
 * tabs and the home page's tiles now, and whose log-out button sat at the
 * very bottom of the screen, under the phone browser's own toolbar.
 */
export function AccountSheet({
  name,
  portalName,
  balance,
  accountHref,
  tour = false,
  children,
}: {
  name: string;
  portalName: string;
  balance: number;
  accountHref: string;
  /** Whether this student has the intro tour (components/intro-tour). */
  tour?: boolean;
  /** The log-out form: a server action, so rendered on the server and passed in. */
  children: React.ReactNode;
}) {
  const lang = useUiLang();
  const t = shellText[lang];
  const tt = tourText[lang];
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  // Close on navigation, compared during render as the menus do.
  const [lastPathname, setLastPathname] = useState(pathname);
  if (pathname !== lastPathname) {
    setLastPathname(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const initial = (name || "?").trim().charAt(0).toUpperCase();

  return (
    <div className="md:hidden">
      <button
        type="button"
        data-tour="account-phone"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={t.myAccount}
        className="flex h-9 w-9 items-center justify-center rounded-full bg-violet-100 text-sm font-semibold text-violet-800 active:scale-95"
      >
        {initial}
      </button>

      {open && (
        <div className="fixed inset-0 z-50">
          <button
            type="button"
            aria-label={t.closeMenu}
            onClick={() => setOpen(false)}
            className="animate-fade-in absolute inset-0 cursor-default bg-slate-900/30"
          />
          <div className="animate-fade-in absolute top-16 right-3 left-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-violet-100 text-lg font-semibold text-violet-800">
                {initial}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-slate-900">{name}</p>
                <p className="truncate text-xs text-slate-500">{portalName}</p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-sm font-semibold text-amber-800 ring-1 ring-amber-100">
                <span aria-hidden>🪙</span>
                {balance.toLocaleString()}
              </span>
            </div>
            <div className="mt-4 flex flex-col gap-2">
              <Link
                href={accountHref}
                className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-medium text-slate-700 hover:bg-slate-50"
              >
                <span className="text-slate-400">
                  <LinkIcon href="/account" />
                </span>
                {t.changePassword}
              </Link>
              {tour && (
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    window.dispatchEvent(new Event(START_TOUR_EVENT));
                  }}
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[15px] font-medium text-slate-700 hover:bg-slate-50"
                >
                  <span aria-hidden className="w-5 text-center">
                    🧭
                  </span>
                  {tt.takeTour}
                </button>
              )}
              {children}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
