// Holiday touches that switch themselves on and off by the calendar, so
// nobody has to remember to change the portal on the day. Pure (no server
// imports): lib/brand.ts uses it from client components too.

/** A stretch of time, from `from` up to (not including) `until`, in epoch ms. */
export type Season = { from: number; until: number };

// Malaysia is a fixed UTC+8 with no daylight saving (as lib/announcements.ts
// explains), so a plain offset is exact. Written out rather than imported
// from there to keep this file free of anything client code should not load.
const malaysia = (wallClock: string) => Date.parse(`${wallClock}+08:00`);

/** Christmas 2026: 23 to 26 Dec, Malaysia time (started a day early, on the eve of Christmas Eve, at the centre's request). */
export const CHRISTMAS_2026: Season = {
  from: malaysia("2026-12-23T00:00:00"),
  until: malaysia("2026-12-27T00:00:00"),
};

export function inSeason(season: Season, now: number = Date.now()): boolean {
  return season.from <= now && now < season.until;
}

/**
 * The holiday wishes on screen right now, shown with the admins' notices: in
 * the top bar after login and on every login page, to every centre. Same
 * shape as a LiveAnnouncement (lib/announcements.server).
 */
export function seasonalNotices(now: number = Date.now()): { id: string; message: string }[] {
  const notices: { id: string; message: string }[] = [];
  if (inSeason(CHRISTMAS_2026, now)) {
    notices.push({
      id: "season-christmas-2026",
      message: "🎄 Wishing everyone a Merry Christmas and Happy Holidays! 祝大家圣诞快乐，假期愉快！",
    });
  }
  return notices;
}
