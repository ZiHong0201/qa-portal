"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useUiLang } from "@/components/ui-language";
import { feedbackTextFor } from "@/lib/text/feedback";
import { seeMyReplies } from "@/lib/actions/feedback";
import type { BrandKey } from "@/lib/brand";

// Fired on the Feedback page once the replies shown are recorded as seen, so
// the chip in the bar goes at once rather than on the next page load.
const REPLIES_SEEN_EVENT = "portal:feedback-replies-seen";

/**
 * The 💬 chip in the student's bar: feedback the teacher has replied to (or
 * given a status) since the student last opened their Feedback page. Nothing
 * shows while there is nothing new. Like the marked chip beside it.
 */
export function ReplyChip({
  count,
  href,
  brand,
  className = "",
}: {
  count: number;
  href: string;
  brand: BrandKey;
  className?: string;
}) {
  const t = feedbackTextFor(useUiLang(), brand);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const onSeen = () => setSeen(true);
    window.addEventListener(REPLIES_SEEN_EVENT, onSeen);
    return () => window.removeEventListener(REPLIES_SEEN_EVENT, onSeen);
  }, []);
  if (count <= 0 || seen) return null;
  return (
    <Link
      href={href}
      title={t.newReplies(count)}
      aria-label={t.newReplies(count)}
      className={`relative inline-flex items-center gap-1 rounded-full bg-violet-600 px-2.5 py-1 text-sm font-bold whitespace-nowrap text-white shadow-sm ring-2 ring-violet-200 hover:bg-violet-700 ${className}`}
    >
      <span aria-hidden>💬</span>
      <span>{count > 99 ? "99+" : count}</span>
      <span aria-hidden className="absolute -top-0.5 -right-0.5 flex h-2.5 w-2.5">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75" />
        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-red-600" />
      </span>
    </Link>
  );
}

/**
 * On the Feedback page: records the new replies shown as seen, once, after
 * the page is on screen. From the browser rather than while rendering, so a
 * link prefetch cannot clear the chip before the student looks.
 */
export function MarkRepliesSeen({ ids }: { ids: string[] }) {
  const done = useRef(false);
  useEffect(() => {
    if (done.current || ids.length === 0) return;
    done.current = true;
    seeMyReplies(ids)
      .then(() => window.dispatchEvent(new Event(REPLIES_SEEN_EVENT)))
      .catch(() => {
        // Left unseen; the chip simply stays until the next visit.
      });
  }, [ids]);
  return null;
}
