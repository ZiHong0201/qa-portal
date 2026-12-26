import { CHECK_IN_TIME_ZONE } from "@/lib/check-in";
import { dateLocale, type UiLang } from "@/lib/i18n";

// A set's deadline (QuestionSet.dueAt). It never closes the set: students can
// still answer afterwards for full marks, and those answers count as late.
// Lateness is worked out from the times, never stored, so moving a deadline
// puts every answer right at once.

/** An answer sent after the deadline. No deadline, never late. */
export function isLate(answeredAt: Date, dueAt: Date | null): boolean {
  return dueAt !== null && answeredAt > dueAt;
}

/** A deadline as "Fri, 2 Jan, 23:59", in Malaysian time. */
export function formatDue(dueAt: Date, lang: UiLang = "en"): string {
  return dueAt.toLocaleString(dateLocale(lang), {
    timeZone: CHECK_IN_TIME_ZONE,
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
}
