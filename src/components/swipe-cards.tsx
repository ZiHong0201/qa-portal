"use client";

import { useCallback, useRef, useState } from "react";
import { useUiLang } from "@/components/ui-language";

const TEXT = {
  en: { previous: "Previous", next: "Next", go: (i: number, n: number) => `Show ${i} of ${n}` },
  zh: { previous: "上一张", next: "下一张", go: (i: number, n: number) => `第 ${i} 张，共 ${n} 张` },
} as const;

/**
 * A row of cards to swipe left and right. The swiping is the browser's own
 * sideways scrolling, snapping to a card, so a finger or a trackpad just
 * works. Spread `track` on the scrolling row, whose children are the cards.
 */
export function useSwipe(count: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const index = Math.min(at, Math.max(0, count - 1));

  const go = useCallback((i: number) => {
    const row = ref.current;
    const card = row?.children[i] as HTMLElement | undefined;
    if (!row || !card) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    row.scrollTo({
      left: card.offsetLeft - (row.clientWidth - card.offsetWidth) / 2,
      behavior: still ? "auto" : "smooth",
    });
  }, []);

  // The card nearest the middle is the one being looked at.
  const onScroll = useCallback(() => {
    const row = ref.current;
    if (!row) return;
    const middle = row.scrollLeft + row.clientWidth / 2;
    const gaps = Array.from(row.children as HTMLCollectionOf<HTMLElement>, (c) =>
      Math.abs(c.offsetLeft + c.offsetWidth / 2 - middle)
    );
    setAt(gaps.indexOf(Math.min(...gaps)));
  }, []);

  return { index, go, track: { ref, onScroll } };
}

/** Looks for the scrolling row: `relative` so a card's offset is from it. */
export const SWIPE_ROW =
  "relative flex snap-x snap-mandatory items-center overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden";

/** Arrows and dots under the cards. Nothing for a single card. */
export function SwipeControls({
  count,
  index,
  go,
  tone = "light",
}: {
  count: number;
  index: number;
  go: (i: number) => void;
  /** "dark" on a dark background. */
  tone?: "light" | "dark";
}) {
  const t = TEXT[useUiLang()] ?? TEXT.en;
  if (count < 2) return null;
  const dark = tone === "dark";
  const arrow = `flex h-9 w-9 items-center justify-center rounded-full text-2xl leading-none transition-colors disabled:opacity-30 ${
    dark ? "bg-white/15 text-white enabled:hover:bg-white/25" : "bg-slate-100 text-slate-700 enabled:hover:bg-slate-200"
  }`;

  return (
    <div className="mt-2 flex items-center justify-center gap-2">
      <button type="button" className={arrow} aria-label={t.previous} disabled={index === 0} onClick={() => go(index - 1)}>
        <span aria-hidden className="-mt-1">&lsaquo;</span>
      </button>
      <div className="flex">
        {Array.from({ length: count }, (_, i) => (
          // The padding is the tap area; the dot itself is small.
          <button
            key={i}
            type="button"
            className="p-1.5"
            aria-label={t.go(i + 1, count)}
            aria-current={i === index}
            onClick={() => go(i)}
          >
            <span
              className={`block h-2 rounded-full transition-all ${i === index ? "w-5" : "w-2"} ${
                i === index ? (dark ? "bg-white" : "bg-slate-600") : dark ? "bg-white/40" : "bg-slate-300"
              }`}
            />
          </button>
        ))}
      </div>
      <button type="button" className={arrow} aria-label={t.next} disabled={index === count - 1} onClick={() => go(index + 1)}>
        <span aria-hidden className="-mt-1">&rsaquo;</span>
      </button>
    </div>
  );
}
