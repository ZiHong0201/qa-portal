"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useUiLang } from "@/components/ui-language";
import { newSetsText } from "@/lib/text/new-sets";
import { markNewSetsSeen } from "@/lib/actions/new-sets";

// Fired on the new sets page once the visit is recorded, so the chip in the
// bar goes at once rather than on the next page load.
const NEW_SETS_SEEN_EVENT = "portal:new-sets-seen";

/**
 * The 📚 chip in the student's bar: sets released for their form and subjects
 * since they last looked. Nothing shows while there is nothing new. Like the
 * marked chip beside it.
 */
export function NewSetsChip({ count, href, className = "" }: { count: number; href: string; className?: string }) {
  const t = newSetsText[useUiLang()];
  // The count that was seen, so a set released later brings the chip back
  // without a full reload.
  const [seenCount, setSeenCount] = useState<number | null>(null);
  useEffect(() => {
    const onSeen = () => setSeenCount(count);
    window.addEventListener(NEW_SETS_SEEN_EVENT, onSeen);
    return () => window.removeEventListener(NEW_SETS_SEEN_EVENT, onSeen);
  }, [count]);
  // Back to nothing new: forget it, or a later release of as many would stay hidden.
  if (count === 0 && seenCount !== null) setSeenCount(null);
  if (count <= 0 || seenCount === count) return null;
  return (
    <Link
      href={href}
      title={t.chipLabel(count)}
      aria-label={t.chipLabel(count)}
      className={`relative inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-1 text-sm font-bold whitespace-nowrap text-white shadow-sm ring-2 ring-emerald-200 hover:bg-emerald-700 ${className}`}
    >
      <span aria-hidden>📚</span>
      <span className="hidden lg:inline">{t.chipShort}</span>
      <span>{count > 99 ? "99+" : count}</span>
      <span aria-hidden className="absolute -top-0.5 -right-0.5 flex h-2.5 w-2.5">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75" />
        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-red-600" />
      </span>
    </Link>
  );
}

/**
 * On the new sets page: records the visit, once, after the page is on screen.
 * From the browser rather than while rendering, so a link prefetch cannot
 * clear the chip before the student looks.
 */
export function MarkNewSetsSeen({ shownAt }: { shownAt: string }) {
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    done.current = true;
    markNewSetsSeen(shownAt)
      .then(() => window.dispatchEvent(new Event(NEW_SETS_SEEN_EVENT)))
      .catch(() => {
        // Left unseen; the chip simply stays until the next visit.
      });
  }, [shownAt]);
  return null;
}
