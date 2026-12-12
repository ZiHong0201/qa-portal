"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type Tab = { href: string; label: string; icon: "children" | "fees" | "account" };

const ICONS: Record<Tab["icon"], React.ReactNode> = {
  children: (
    <path
      d="M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20a6.5 6.5 0 0 1 13 0M17 11a3 3 0 1 0 0-6M18.5 20h3a5.5 5.5 0 0 0-4-5.3"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  ),
  fees: (
    <path
      d="M6 3h12v18l-3-2-3 2-3-2-3 2V3zM9 8h6M9 12h6"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  ),
  account: (
    <path
      d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  ),
};

/**
 * The parent's pages on a phone: three tabs along the bottom, as in any app,
 * clear of the home-bar on phones that have one. Hidden from a tablet up,
 * where the top bar has room for the same links. Layered under the top bar
 * (z-30), so the menu it opens - and the log-out at its foot - covers this.
 */
export function ParentTabBar({ tabs }: { tabs: Tab[] }) {
  const path = usePathname();
  const current = (href: string) => (href === "/parent" ? path === "/parent" || path.startsWith("/parent/children") : path.startsWith(href));
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-gray-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:hidden">
      <ul className="mx-auto grid max-w-md grid-cols-3">
        {tabs.map((tab) => {
          const on = current(tab.href);
          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                aria-current={on ? "page" : undefined}
                className={`flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold ${on ? "text-(--pa)" : "text-gray-500"}`}
              >
                <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" aria-hidden>
                  {ICONS[tab.icon]}
                </svg>
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
