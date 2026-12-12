"use client";

import { useSyncExternalStore } from "react";
import { THEME_COOKIE, type Theme } from "@/lib/theme";
import { useUiLang } from "@/components/ui-language";
import { shellText } from "@/lib/text/shell";

// The theme lives on <html data-theme>, set by the root layout from the
// cookie. Every toggle on the page watches that attribute, so the bar's and
// the account sheet's stay in step when either is pressed.
function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

function current(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

function apply(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  // A year, for the whole site: the theme follows the student to every page.
  document.cookie = `${THEME_COOKIE}=${theme}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
}

/**
 * The Day / Night switch: a sun in the night theme, a moon in the day one,
 * showing what pressing it will do. With `label`, it also names the theme
 * it switches to, for the account sheet's list.
 */
export function ThemeToggle({ initial, label = false, className = "" }: { initial: Theme; label?: boolean; className?: string }) {
  const t = shellText[useUiLang()];
  const theme = useSyncExternalStore(subscribe, current, () => initial);
  const next: Theme = theme === "dark" ? "light" : "dark";
  const name = next === "dark" ? t.nightTheme : t.dayTheme;

  return (
    <button
      type="button"
      onClick={() => apply(next)}
      aria-label={name}
      title={name}
      className={
        label
          ? `flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-medium text-slate-700 hover:bg-slate-50 ${className}`
          : `flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50 ${className}`
      }
    >
      <span className={label ? "text-slate-400" : ""}>
        {next === "dark" ? (
          <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" aria-hidden="true">
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4" />
          </svg>
        )}
      </span>
      {label && name}
    </button>
  );
}
