"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useUiLang } from "@/components/ui-language";
import { shellText } from "@/lib/text/shell";
import type { Brand } from "@/lib/brand";
import { BrandLogo } from "@/components/brand-avatar";

export type NavLink = {
  href: string;
  label: string;
  /** A red count beside the link, e.g. answers waiting on the Review page. */
  badge?: number;
};

/** A small red pill with a number, for something waiting on this page. */
export function CountBadge({ count, className = "" }: { count: number; className?: string }) {
  return (
    <span
      className={`inline-flex min-w-[1.25rem] items-center justify-center rounded-full bg-red-600 px-1.5 text-[11px] leading-5 font-bold text-white no-underline ${className}`}
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}

/**
 * One small glyph per destination, so the drawer scans as a menu. Chosen by
 * address rather than label, since a student's labels may be in Chinese.
 */
export function LinkIcon({ href, size = 18 }: { href: string; size?: number }) {
  const common = {
    viewBox: "0 0 24 24",
    width: size,
    height: size,
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  switch (href) {
    case "/dashboard":
      return (
        <svg {...common}>
          <path d="M3 10.5 12 3l9 7.5" />
          <path d="M5 10v10h14V10" />
        </svg>
      );
    case "/dashboard/sets":
    case "/admin/sets":
      return (
        <svg {...common}>
          <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H19v16H5.5A1.5 1.5 0 0 1 4 18.5Z" />
          <path d="M8 4v16" />
        </svg>
      );
    case "/dashboard/bots":
      return (
        <svg {...common}>
          {/* a robot's head with an antenna */}
          <rect x="5" y="8" width="14" height="11" rx="3" />
          <path d="M12 8V4.5M12 4.5h.01" />
          <path d="M9.5 13v.5M14.5 13v.5M10 16.5h4" />
        </svg>
      );
    case "/dashboard/live":
    case "/admin/live":
      return (
        <svg {...common}>
          {/* a lightning bolt: the quiz answered against the clock */}
          <path d="M13 3 5 13.5h6L10 21l9-11h-6.5z" />
        </svg>
      );
    case "/dashboard/simulations":
    case "/admin/simulations":
      return (
        <svg {...common}>
          {/* a conical flask */}
          <path d="M9.5 3h5M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3" />
          <path d="M7.5 15h9" />
        </svg>
      );
    case "/dashboard/papers":
    case "/admin/papers":
      return (
        <svg {...common}>
          {/* a page with its corner folded and lines of text */}
          <path d="M6 3h8l4 4v14H6z" />
          <path d="M14 3v4h4M9 12h6M9 16h6" />
        </svg>
      );
    case "/dashboard/catalogue":
    case "/admin/catalogue":
      return (
        <svg {...common}>
          <path d="M3 8h18v12H3z" />
          <path d="M3 8l2-4h14l2 4M12 8v12" />
        </svg>
      );
    case "/dashboard/recordings":
      // The 🎥 the recordings themselves are listed with, rather than a line
      // icon, so the menu entry and the page match. Sized to the 18px icons.
      return (
        <span
          aria-hidden
          style={{ width: size, height: size, fontSize: Math.round(size * 0.83) }}
          className="inline-flex items-center justify-center leading-none"
        >
          🎥
        </span>
      );
    case "/dashboard/leaderboard":
      return (
        <svg {...common}>
          <path d="M8 4h8v5a4 4 0 0 1-8 0z" />
          <path d="M8 5H5v2a3 3 0 0 0 3 3M16 5h3v2a3 3 0 0 1-3 3" />
          <path d="M12 13v4M9 20h6" />
        </svg>
      );
    case "/admin/students":
      return (
        <svg {...common}>
          <circle cx="9" cy="8" r="3.2" />
          <path d="M3.5 19a5.5 5.5 0 0 1 11 0" />
          <path d="M16 6.5a3 3 0 0 1 0 5.5M17.5 19a5 5 0 0 0-2-4" />
        </svg>
      );
    case "/admin/review":
      return (
        <svg {...common}>
          <path d="M4 5h16v11H8l-4 4z" />
          <path d="M9 10.5l2 2 4-4" />
        </svg>
      );
    case "/dashboard/game":
      return (
        <svg {...common}>
          {/* a game controller */}
          <path d="M7 8h10a4 4 0 0 1 4 4v1.5a3 3 0 0 1-5.4 1.8L14.5 14h-5l-1.1 1.3A3 3 0 0 1 3 13.5V12a4 4 0 0 1 4-4z" />
          <path d="M8 10.5v3M6.5 12h3" />
          <path d="M15.5 11h.01M17.5 13h.01" />
        </svg>
      );
    case "/dashboard/pet":
      return (
        <svg {...common}>
          {/* horns and a round head, echoing the study pet */}
          <path d="M7 9 L5.5 4 L10 6.5 Z" />
          <path d="M17 9 L18.5 4 L14 6.5 Z" />
          <ellipse cx="12" cy="12" rx="7" ry="6" />
          <path d="M9.5 11.5 v1 M14.5 11.5 v1" />
          <path d="M10.5 15 q 1.5 1.2 3 0" />
        </svg>
      );
    case "/admin/timetable":
      return (
        <svg {...common}>
          <rect x="4" y="5" width="16" height="15" rx="2" />
          <path d="M4 10h16M9 3v4M15 3v4" />
          <path d="M8 14h3M8 17h6" />
        </svg>
      );
    case "/admin/announcements":
      return (
        <svg {...common}>
          <path d="M3 11v2a1 1 0 0 0 1 1h3l6 4V6L7 10H4a1 1 0 0 0-1 1Z" />
          <path d="M7 14v3a2 2 0 0 0 4 0v-1" />
          <path d="M17 9a4 4 0 0 1 0 6" />
        </svg>
      );
    case "/dashboard/feedback":
    case "/admin/feedback":
      return (
        <svg {...common}>
          <path d="M4 5h16v11H9l-5 4z" />
          <path d="M12 7.5l1 2.1 2.3.3-1.7 1.6.4 2.3-2-1.1-2 1.1.4-2.3-1.7-1.6 2.3-.3z" />
        </svg>
      );
    case "/account":
      return (
        <svg {...common}>
          <circle cx="8" cy="15" r="4" />
          <path d="m10.8 12.2 9.2-9.2" />
          <path d="m17 6 3 3" />
          <path d="m14.5 8.5 2 2" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8" />
          <path d="M12 8v4l2.5 2.5" />
        </svg>
      );
  }
}

/**
 * The mobile navigation: a hamburger in the top bar and a drawer that slides
 * in from the left.
 *
 * The top bar previously wrapped every link onto two or three cramped rows on
 * a phone. Those links move in here, and the bar keeps only the logo, the
 * points badge and this button.
 *
 * The log-out form is passed in as children because it is a server action -
 * it has to be rendered on the server and handed down, not rebuilt here.
 */
export function NavDrawer({
  links,
  base,
  userName,
  balance,
  brand,
  children,
}: {
  links: NavLink[];
  /** The student's centre's address their links start with; "" for staff. */
  base: string;
  userName: string;
  balance: number | null;
  /** Mr Tan, or the student's centre's own name and logo. */
  brand: Brand;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const lang = useUiLang();
  const t = shellText[lang];
  // Shown on the menu button too, so a waiting count is seen before opening it.
  const waiting = links.reduce((sum, l) => sum + (l.badge ?? 0), 0);

  // Close on navigation. Compared during render rather than in an effect:
  // the drawer lives in the layout, so it survives the route change and would
  // otherwise stay open over the new page.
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
    // Stop the page behind the drawer scrolling under it.
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t.openMenu}
        aria-expanded={open}
        className="relative -ml-1 rounded-lg p-2 text-sky-800 hover:bg-sky-50 active:scale-95 md:hidden"
      >
        {waiting > 0 && <CountBadge count={waiting} className="absolute -top-0.5 -right-1" />}
        <svg
          viewBox="0 0 24 24"
          width={22}
          height={22}
          fill="none"
          stroke="currentColor"
          strokeWidth={1.9}
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
      </button>

      {open && (
        <div className="fixed inset-0 z-50 md:hidden">
          <button
            type="button"
            aria-label={t.closeMenu}
            onClick={() => setOpen(false)}
            className="animate-fade-in absolute inset-0 cursor-default bg-slate-900/40"
          />

          <div className="animate-drawer-in absolute inset-y-0 left-0 flex w-72 max-w-[85%] flex-col bg-white shadow-2xl">
            <div className="bg-gradient-to-br from-sky-600 to-indigo-600 px-5 pt-5 pb-4 text-white">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <BrandLogo brand={brand} size={44} className="rounded-xl ring-2 ring-white/40" />
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{userName}</p>
                    <p className="text-xs text-sky-100">
                      {brand.portalName[lang]}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label={t.closeMenu}
                  className="-mt-1 -mr-2 rounded-lg p-2 text-white/80 hover:bg-white/10"
                >
                  <svg
                    viewBox="0 0 24 24"
                    width={18}
                    height={18}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    strokeLinecap="round"
                    aria-hidden="true"
                  >
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
              </div>

              {balance !== null && (
                <p className="mt-4 inline-flex items-baseline gap-1 rounded-full bg-white/15 px-3 py-1 text-sm ring-1 ring-white/25">
                  <span className="font-bold">{balance.toLocaleString()}</span>
                  <span className="text-xs text-sky-100">{t.points}</span>
                </p>
              )}
            </div>

            <nav className="flex-1 overflow-y-auto p-3">
              {links.map((link) => {
                // The page the link is for, without the centre's address.
                const page = base && link.href.startsWith(`${base}/`) ? link.href.slice(base.length) : link.href;
                const active =
                  pathname === link.href ||
                  (page !== "/dashboard" &&
                    page !== "/admin" &&
                    pathname.startsWith(link.href));
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setOpen(false)}
                    className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-medium transition-colors ${
                      active
                        ? "bg-sky-50 text-sky-700"
                        : "text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <span
                      className={active ? "text-sky-600" : "text-slate-400"}
                    >
                      <LinkIcon href={page} />
                    </span>
                    {link.label}
                    {!!link.badge && <CountBadge count={link.badge} className="ml-auto" />}
                  </Link>
                );
              })}
            </nav>

            <div className="border-t border-slate-100 p-3">{children}</div>
          </div>
        </div>
      )}
    </>
  );
}
