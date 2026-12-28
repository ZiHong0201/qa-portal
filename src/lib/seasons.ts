// Which design the portal wears: the normal day's, or a festival's, by the
// calendar or by the super admin's choice (/admin/master-data/backgrounds).
// Pure (no server imports): the admin form uses it in the browser. The saved
// settings are read in seasons.server.ts; the drawings are in
// components/festive.
//
// Days are "YYYY-MM-DD" in Malaysian time, and a design's last day counts.

import { dayKey } from "@/lib/check-in";

/** The festivals, in the order the year brings them; "own" is a slot for the admin's own occasion. */
export const FESTIVALS = ["cny", "raya", "merdeka", "deepavali", "christmas", "own"] as const;
export type Festival = (typeof FESTIVALS)[number];

/** Every design the portal can wear. "plain" is the bare grey page. */
export type LookKey = Festival | "everyday" | "plain";

/** The designs with settings of their own: all but the bare page. */
export const DESIGNS = ["everyday", ...FESTIVALS] as const;
export type Design = (typeof DESIGNS)[number];

/** How the pieces in the background move. */
export const MOVES = {
  fall: "Falling, like snow",
  rise: "Rising slowly",
  fixed: "Fixed places",
} as const;
export type Move = keyof typeof MOVES;

export const DESIGN_NAMES: Record<LookKey, string> = {
  everyday: "Normal day",
  plain: "Plain page",
  cny: "Chinese New Year",
  raya: "Hari Raya",
  merdeka: "Hari Merdeka",
  deepavali: "Deepavali",
  christmas: "Christmas",
  own: "Your own occasion",
};

/** What falls (or rises, or sits) in each design until the admin uploads pictures. */
export const DRAWN_PIECES: Record<Design, string> = {
  everyday: "science doodles",
  cny: "plum blossoms and petals",
  raya: "stars and crescents",
  merdeka: "confetti in the flag's colours",
  deepavali: "sparks of lamplight",
  christmas: "snowflakes",
  own: "nothing yet: upload your pictures",
};

const DEFAULT_MOVE: Record<Design, Move> = {
  everyday: "fixed",
  cny: "fall",
  raya: "fixed",
  merdeka: "fall",
  deepavali: "rise",
  christmas: "fall",
  own: "fall",
};

export const MAX_PICTURES = 6;
export const MAX_OWN_NAME = 40;

export type Days = { from: string; until: string };

// The days each festival shows without anyone setting them. Festival dates
// from the Prime Minister's Department's list of federal public holidays for
// 2027 (kabinet.gov.my, HKA_2027.pdf): Chinese New Year 6 Feb, Hari Raya
// Puasa 10 Mar and Deepavali 28 Oct, the last two marked "subject to change".
// Each starts about a week early. A later year needs its own line here, or
// the admin's own dates.
const CALENDAR: Partial<Record<Festival, Days[]>> = {
  cny: [{ from: "2027-01-30", until: "2027-02-20" }], // to Chap Goh Mei
  raya: [{ from: "2027-03-03", until: "2027-03-17" }],
  deepavali: [{ from: "2027-10-21", until: "2027-10-31" }],
};

/** Merdeka (to Malaysia Day) and Christmas keep the same dates every year. */
const EVERY_YEAR: Partial<Record<Festival, { from: string; until: string }>> = {
  merdeka: { from: "08-24", until: "09-16" },
  christmas: { from: "12-23", until: "12-26" },
};

/** One design's settings, as the admin saved them. */
export type DesignSettings = {
  /** Shows by itself on its days. Always true for the normal day. */
  on: boolean;
  /** The admin's own days, in place of the calendar's for that year. */
  days: Days | null;
  move: Move;
  /** The admin's pictures (Blob addresses), in place of the drawn pieces. */
  pictures: string[];
};

export type LookSettings = {
  /** A design put up by hand, over the calendar, until taken down. */
  pick: LookKey | null;
  /** What a day with no festival shows. */
  normal: "everyday" | "plain";
  ownName: string;
  designs: Record<Design, DesignSettings>;
};

/** What a page needs to draw the background. */
export type Look = { key: LookKey; move: Move; pictures: string[] };

export const LOOKS_KEY = "backgroundDesigns";

export const isDesign = (v: unknown): v is Design => DESIGNS.includes(v as Design);
export const isLookKey = (v: unknown): v is LookKey => v === "plain" || isDesign(v);
export const isMove = (v: unknown): v is Move => typeof v === "string" && Object.hasOwn(MOVES, v);

/** A real day, "2027-02-06"; "2027-02-31" is not one. */
export function isRealDay(v: unknown): v is string {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

/** The stored settings, with the defaults for anything missing or unreadable. */
export function parseLookSettings(stored: string | null | undefined): LookSettings {
  let saved: Record<string, unknown> = {};
  try {
    const parsed: unknown = JSON.parse(stored ?? "{}");
    if (parsed && typeof parsed === "object") saved = parsed as Record<string, unknown>;
  } catch {
    // Unreadable: the defaults below.
  }
  const savedDesigns = (saved.designs ?? {}) as Record<string, Partial<DesignSettings> | undefined>;
  const designs = {} as Record<Design, DesignSettings>;
  for (const design of DESIGNS) {
    const s = savedDesigns[design] ?? {};
    const days = s.days;
    designs[design] = {
      // The admin's own occasion waits for pictures and days.
      on: design === "everyday" || (typeof s.on === "boolean" ? s.on : design !== "own"),
      days: days && isRealDay(days.from) && isRealDay(days.until) && days.from <= days.until ? { from: days.from, until: days.until } : null,
      move: isMove(s.move) ? s.move : DEFAULT_MOVE[design],
      pictures: Array.isArray(s.pictures)
        ? s.pictures.filter((p): p is string => typeof p === "string" && p.startsWith("https://")).slice(0, MAX_PICTURES)
        : [],
    };
  }
  return {
    pick: isLookKey(saved.pick) ? saved.pick : null,
    normal: saved.normal === "plain" ? "plain" : "everyday",
    ownName: typeof saved.ownName === "string" ? saved.ownName.slice(0, MAX_OWN_NAME) : "",
    designs,
  };
}

export const designName = (key: LookKey, settings: LookSettings) =>
  (key === "own" && settings.ownName) || DESIGN_NAMES[key];

/**
 * The days a festival shows this time round: the admin's own, until they have
 * passed; then the calendar's for a later year; null when neither is known.
 * A year the admin set by hand is never topped up from the calendar, or a
 * window they had shortened would come back on.
 */
export function daysFor(festival: Festival, settings: LookSettings, today: string = dayKey()): Days | null {
  const own = settings.designs[festival].days;
  if (own && own.until >= today) return own;
  const year = Number(today.slice(0, 4));
  const yearly = EVERY_YEAR[festival];
  const known = yearly
    ? [year, year + 1].map((y) => ({ from: `${y}-${yearly.from}`, until: `${y}-${yearly.until}` }))
    : (CALENDAR[festival] ?? []);
  return known.find((d) => d.until >= today && (!own || d.from.slice(0, 4) > own.from.slice(0, 4))) ?? null;
}

export type DesignState = "now" | "next" | "off" | "undated";

/** Where a festival stands on the calendar, whatever has been put up by hand. */
export function stateOf(festival: Festival, settings: LookSettings, today: string = dayKey()): DesignState {
  if (!settings.designs[festival].on) return "off";
  const days = daysFor(festival, settings, today);
  if (!days) return "undated";
  return days.from <= today ? "now" : "next";
}

/** The design the calendar calls for today. Two at once: the one that started last. */
export function calendarLook(settings: LookSettings, today: string = dayKey()): LookKey {
  const running = FESTIVALS.filter((f) => stateOf(f, settings, today) === "now").sort((a, b) =>
    daysFor(b, settings, today)!.from.localeCompare(daysFor(a, settings, today)!.from)
  );
  return running[0] ?? settings.normal;
}

/** What the portal wears today: the design put up by hand, else the calendar's. */
export function lookToday(settings: LookSettings, today: string = dayKey()): Look {
  const key = settings.pick ?? calendarLook(settings, today);
  if (key === "plain") return { key, move: "fixed", pictures: [] };
  const { move, pictures } = settings.designs[key];
  return { key, move, pictures };
}

/**
 * The holiday wishes on screen right now, shown with the admins' notices: in
 * the top bar after login and on every login page, to every centre. Same
 * shape as a LiveAnnouncement (lib/announcements.server).
 */
export function seasonalNotices(look: LookKey): { id: string; message: string }[] {
  if (look !== "christmas") return [];
  return [
    {
      id: "season-christmas",
      message: "🎄 Wishing everyone a Merry Christmas and Happy Holidays! 祝大家圣诞快乐，假期愉快！",
    },
  ];
}
