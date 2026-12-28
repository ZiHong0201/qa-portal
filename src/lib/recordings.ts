// Pure class-recording rules: prices, who may watch what and until when, and
// reading recordings.csv. No Prisma, so client components can import the
// numbers. Queries and the import live in recordings.server.ts.

/**
 * What recordings cost, in points. Set by an admin on /admin/recordings and
 * stored in PortalSetting; these are the prices until they first do.
 */
export type RecordingPrices = {
  /** The newest recording of a class - the one a student most likely missed. */
  latest: number;
  /** Any older recording of the class. */
  older: number;
};

export const DEFAULT_RECORDING_PRICES: RecordingPrices = { latest: 50, older: 100 };

/** The most a recording can be set to cost - far past any sensible price. */
export const MAX_RECORDING_PRICE = 100_000;

/**
 * The switch for the whole feature, in PortalSetting. Off hides the
 * Recordings page and link from every student, including recordings they
 * already paid for, until it is switched back on. On unless set to "false".
 * Here rather than in recordings.server.ts so the nav's query can read it.
 */
export const RECORDINGS_ENABLED_KEY = "recordings.enabled";

export function recordingsSwitchedOn(stored: string | null | undefined): boolean {
  return stored !== "false";
}

/** Where a recording sits among its class's recordings, newest first. */
export type RecordingOrder = { day: string; startTime: string };

/** Newer first: by day, then by start time on the same day. */
export function newerFirst(a: RecordingOrder, b: RecordingOrder): number {
  if (a.day !== b.day) return a.day < b.day ? 1 : -1;
  if (a.startTime !== b.startTime) return a.startTime < b.startTime ? 1 : -1;
  return 0;
}

/** What a recording costs at these prices: the latest of its class, or older. */
export function recordingCost(isLatest: boolean, prices: RecordingPrices): number {
  return isLatest ? prices.latest : prices.older;
}

/**
 * Whether Zoom still has it. `deletesOn` is the first day it is gone, so a
 * recording is watchable up to and including the day before. Both are
 * Malaysian "YYYY-MM-DD" day keys, which compare as plain strings.
 */
export function isWatchable(deletesOn: string, today: string): boolean {
  return today < deletesOn;
}

/**
 * Days after the class that a recording with a Drive video can be exchanged
 * for. Drive keeps it for good, so this is the portal's own limit.
 */
export const DRIVE_OFFER_DAYS = 30;

/** Days a student has to watch a recording after exchanging for it, unless an admin sets another number. */
export const DEFAULT_WATCH_DAYS = 10;
export const MAX_WATCH_DAYS = 365;

/** The last day an exchange can be watched, whatever happens to the video. */
export function watchUntilOf(purchase: { watchUntil: string | null; day: string }): string {
  return purchase.watchUntil ?? addDays(purchase.day, DEFAULT_WATCH_DAYS);
}

/**
 * The last day a recording can really be watched: the student's due date, or
 * the day before Zoom deletes it if that is sooner and Zoom is all there is.
 */
export function lastWatchDay(r: { deletesOn: string; driveFileId: string | null }, due: string): string {
  if (r.driveFileId) return due;
  const zoom = addDays(r.deletesOn, -1);
  return zoom < due ? zoom : due;
}

/**
 * The first day a recording can no longer be exchanged for: when Zoom deletes
 * it, or DRIVE_OFFER_DAYS after the class if it has a Drive video, whichever is
 * later. Someone who exchanged for a Drive video keeps it until their due date.
 */
export function goneOn(r: { day: string; deletesOn: string; driveFileId: string | null }): string {
  if (!r.driveFileId) return r.deletesOn;
  const drive = addDays(r.day, DRIVE_OFFER_DAYS);
  return drive > r.deletesOn ? drive : r.deletesOn;
}

/** What moves across a recording while it plays: whose lesson, and who is watching. */
export function recordingWatermark(name: string): string {
  return `Mr Tan Physics-${name}`;
}

/**
 * The file id in a Google Drive link, or null if it is not a link to a file:
 * https://drive.google.com/file/d/<id>/view, or ...open?id=<id>.
 */
export function driveFileIdFrom(link: string): string | null {
  let url: URL;
  try {
    url = new URL(link.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.hostname !== "drive.google.com") return null;
  const id = /^\/file\/(?:u\/\d+\/)?d\/([^/]+)/.exec(url.pathname)?.[1] ?? url.searchParams.get("id");
  return id && /^[\w-]{20,100}$/.test(id) ? id : null;
}

/** The portal's grade name for a CSV "form" number: 2 -> "Form 2". */
export function gradeForForm(form: number): string {
  return `Form ${form}`;
}

/** One usable row of recordings.csv, in the portal's terms. */
export type CsvRecording = {
  /** Where it sits in the file, counting the header as line 1. */
  line: number;
  shareLink: string;
  grade: string;
  /** As written in the CSV ("SCIENCE"); matched to a master-data subject by the sync. */
  subject: string;
  className: string;
  lesson: string;
  day: string;
  startTime: string;
  minutes: number;
  deletesOn: string;
};

export type ParsedCsv = {
  rows: CsvRecording[];
  /** Rows that could not be read, with why, for the admin page. */
  skipped: { line: number; reason: string }[];
};

const REQUIRED_COLUMNS = [
  "date",
  "start",
  "class",
  "form",
  "subject",
  "lesson",
  "minutes",
  "zoom_share_link",
  "zoom_deletes_on",
] as const;

/** Splits CSV text into rows of fields, honouring double-quoted fields. */
function splitCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') {
        quoted = false;
      } else {
        field += c;
      }
    } else if (c === '"') {
      quoted = true;
    } else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += c;
    }
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((f) => f.trim() !== ""));
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^\d{1,2}:\d{2}$/;

/**
 * Reads recordings.csv. Columns are found by their header names, so adding or
 * reordering columns in the sheet does not break the sync. A bad row is
 * skipped and reported rather than failing the whole file.
 */
export function parseRecordingsCsv(text: string): ParsedCsv {
  const [header, ...body] = splitCsv(text.replace(/^﻿/, ""));
  if (!header) return { rows: [], skipped: [{ line: 1, reason: "The file is empty." }] };

  const names = header.map((h) => h.trim().toLowerCase());
  const missing = REQUIRED_COLUMNS.filter((c) => !names.includes(c));
  if (missing.length > 0) {
    return { rows: [], skipped: [{ line: 1, reason: `Missing column(s): ${missing.join(", ")}.` }] };
  }
  const col = (row: string[], name: (typeof REQUIRED_COLUMNS)[number]) =>
    (row[names.indexOf(name)] ?? "").trim();

  const rows: CsvRecording[] = [];
  const skipped: ParsedCsv["skipped"] = [];
  body.forEach((row, i) => {
    const line = i + 2; // 1-based, after the header
    const shareLink = col(row, "zoom_share_link");
    const day = col(row, "date");
    const startTime = col(row, "start");
    const deletesOn = col(row, "zoom_deletes_on");
    const form = Number(col(row, "form"));
    const minutes = Number(col(row, "minutes"));
    const subject = col(row, "subject");
    const lesson = col(row, "lesson");
    const className = col(row, "class");

    let reason: string | null = null;
    if (!/^https:\/\/[^\s]+$/.test(shareLink)) reason = "No valid Zoom link.";
    else if (!DAY.test(day)) reason = "Date is not YYYY-MM-DD.";
    else if (!TIME.test(startTime)) reason = "Start time is not HH:MM.";
    else if (!DAY.test(deletesOn)) reason = "Zoom delete date is not YYYY-MM-DD.";
    else if (!Number.isInteger(form) || form < 1 || form > 6) reason = "Form is not a number from 1 to 6.";
    else if (!subject) reason = "No subject.";
    else if (!lesson) reason = "No lesson name.";
    if (reason) {
      skipped.push({ line, reason });
      return;
    }

    rows.push({
      line,
      shareLink,
      grade: gradeForForm(form),
      subject,
      className: className || lesson,
      lesson,
      day,
      startTime: startTime.padStart(5, "0"),
      minutes: Number.isFinite(minutes) && minutes > 0 ? Math.round(minutes) : 0,
      deletesOn,
    });
  });
  return { rows, skipped };
}

// ---------------------------------------------------------------------------
// One recording added by hand: a teacher pasting a Zoom link on
// /admin/recordings, rather than sending recordings.csv.
// ---------------------------------------------------------------------------

/**
 * Days Zoom keeps a recording after the class, for the "Zoom deletes it on"
 * date a teacher's link is given unless they change it. Every recording
 * imported so far has been deleted 12 days after its class.
 */
export const RECORDING_KEEP_DAYS = 12;

/** A "YYYY-MM-DD" day key moved on by whole days. */
export function addDays(day: string, days: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const SUBJECT_SHORT: Record<string, string> = {
  science: "SC",
  physics: "PHY",
  chemistry: "CHEM",
  biology: "BIO",
  mathematics: "MATH",
  "additional mathematics": "AM",
  "add math": "AM",
  english: "ENG",
  sejarah: "SEJ",
  geography: "GEO",
  economy: "ECO",
};

/**
 * The class name the CSV would give a form and subject: "Form 4" and
 * "Physics" make "F4 PHY". A recording's class decides which is the latest
 * of it, so a link added by hand has to land in the same class as the CSV's.
 */
export function classNameFor(grade: string, subject: string): string {
  const number = grade.match(/\d+/)?.[0];
  const short = SUBJECT_SHORT[subject.trim().toLowerCase()] ?? subject.replace(/s+/g, "").slice(0, 4).toUpperCase();
  // "Form 4" -> "F4", "Year 6" -> "Y6": the grade's first letter and number.
  const letter = grade.trim()[0]?.toUpperCase() ?? "";
  return number && letter ? `${letter}${number} ${short}` : `${grade} ${short}`;
}
