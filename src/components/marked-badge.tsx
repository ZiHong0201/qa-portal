"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useUiLang } from "@/components/ui-language";
import { markedText } from "@/lib/text/marked";
import { markMarksSeen } from "@/lib/actions/submissions";

// Fired on the page once the student's new marks are recorded as seen, so the
// badge in the bar goes at once rather than on the next page load.
const MARKS_SEEN_EVENT = "portal:marks-seen";

/**
 * The red "marked" chip in the student's bar: how many written answers a
 * teacher has marked since the student last looked. Leads to the marked
 * answers page. Nothing shows while there is nothing new.
 */
export function MarkedChip({ count, href, className = "" }: { count: number; href: string; className?: string }) {
  const t = markedText[useUiLang()];
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const onSeen = () => setSeen(true);
    window.addEventListener(MARKS_SEEN_EVENT, onSeen);
    return () => window.removeEventListener(MARKS_SEEN_EVENT, onSeen);
  }, []);
  if (count <= 0 || seen) return null;
  return (
    <Link
      href={href}
      title={t.chipLabel(count)}
      aria-label={t.chipLabel(count)}
      className={`relative inline-flex items-center gap-1 rounded-full bg-red-500 px-2.5 py-1 text-sm font-bold whitespace-nowrap text-white shadow-sm ring-2 ring-red-200 hover:bg-red-600 ${className}`}
    >
      <span aria-hidden>📝</span>
      <span className="hidden lg:inline">{t.chipShort}</span>
      <span>{count > 99 ? "99+" : count}</span>
      {/* A soft pulse, so it is noticed without anything popping up. */}
      <span aria-hidden className="absolute -top-0.5 -right-0.5 flex h-2.5 w-2.5">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75" />
        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-red-600" />
      </span>
    </Link>
  );
}

/**
 * On the marked answers page: records the new ones shown as seen, once, after
 * the page is on screen. Done from the browser rather than while rendering,
 * so a link prefetch cannot clear the badge before the student looks.
 */
export function MarkMarksSeen({ ids }: { ids: string[] }) {
  const done = useRef(false);
  useEffect(() => {
    if (done.current || ids.length === 0) return;
    done.current = true;
    markMarksSeen(ids)
      .then(() => window.dispatchEvent(new Event(MARKS_SEEN_EVENT)))
      .catch(() => {
        // Left unseen; the badge simply stays until the next visit.
      });
  }, [ids]);
  return null;
}
