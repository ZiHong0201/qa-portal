// The weekly class timetable (ClassSlot): helpers shared by the admin page
// and the student home. Days are 0 = Sunday ... 6 = Saturday, as Date's
// getDay(); times are Malaysian wall clock, "20:00".

import { CHECK_IN_TIME_ZONE } from "@/lib/check-in";

export const WEEKDAYS_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const WEEKDAYS_SHORT = {
  en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
  zh: ["周日", "周一", "周二", "周三", "周四", "周五", "周六"],
} as const;

export const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

/** "20:00" as "8:00 pm", the way the centres write it on their posters. */
export function formatTime(time: string): string {
  const [h, m] = time.split(":").map(Number);
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
}

/** Today's weekday and the time now, in Malaysia. */
export function malaysiaNow(date: Date = new Date()): { weekday: number; time: string } {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: CHECK_IN_TIME_ZONE,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return {
    weekday: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday")),
    time: `${get("hour")}:${get("minute")}`,
  };
}

export type TimetableSlot = {
  id: string;
  subject: string;
  weekday: number;
  startTime: string;
  endTime: string;
  teacher: string | null;
  place: string | null;
};

/**
 * The week's classes in the order they come up from now: a class later today
 * first, then the rest of the week, then the ones already over today (which
 * come round again next week). `today` marks those still to come today.
 */
export function upcomingOrder<T extends TimetableSlot>(slots: T[], now = malaysiaNow()): (T & { today: boolean })[] {
  const minutesAhead = (s: T) => {
    let days = (s.weekday - now.weekday + 7) % 7;
    if (days === 0 && s.endTime <= now.time) days = 7;
    const [h, m] = s.startTime.split(":").map(Number);
    return days * 24 * 60 + h * 60 + m;
  };
  return [...slots]
    .sort((a, b) => minutesAhead(a) - minutesAhead(b))
    .map((s) => ({ ...s, today: s.weekday === now.weekday && s.endTime > now.time }));
}
