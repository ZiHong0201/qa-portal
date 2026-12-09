import { createHash, timingSafeEqual } from "crypto";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client";
import type { Session } from "next-auth";
import { FRONT_DOORS } from "@/lib/front-door";
import { isAdmin, visibleCentreIds } from "@/lib/permissions";
import { dayKey } from "@/lib/check-in";
import { getStudentBalance } from "@/lib/points";
import {
  isWatchable,
  newerFirst,
  parseRecordingsCsv,
  recordingCost,
  DEFAULT_RECORDING_PRICES,
  MAX_RECORDING_PRICE,
  RECORDINGS_ENABLED_KEY,
  recordingsSwitchedOn,
  type ParsedCsv,
  type RecordingPrices,
} from "@/lib/recordings";

// ---------------------------------------------------------------------------
// Bringing recordings in.
//
// recordings.csv arrives one of two ways, both ending in importRecordingsCsv:
// an admin uploads or pastes it on /admin/recordings, or another program
// (the session that builds the CSV) posts it to /api/recordings/import with
// the token in RECORDINGS_IMPORT_TOKEN.
// ---------------------------------------------------------------------------

/** Every recording imported belongs to this centre: YH Ideal Academy. */
const RECORDINGS_CENTRE_NAME = FRONT_DOORS.yhidealacademy.centreName;

/**
 * The recordings' centre, found by its name in master data as the front door
 * finds it. Read straight from the table rather than the cached centre list,
 * which needs a page request around it - the import API has none.
 */
export async function recordingsCentre(): Promise<{ id: string; name: string } | null> {
  const centres = await prisma.centre.findMany({ select: { id: true, name: true } });
  return centres.find((c) => c.name.toLowerCase() === RECORDINGS_CENTRE_NAME.toLowerCase()) ?? null;
}

const LAST_IMPORT_KEY = "recordings.lastImport";

/**
 * Whether this person runs the recordings: an admin of the centre they belong
 * to, or the super admin. Another centre's admin has no recordings to run.
 */
export async function canManageRecordings(session: Session | null): Promise<boolean> {
  if (!isAdmin(session)) return false;
  const visible = await visibleCentreIds(session);
  if (visible === null) return true;
  const centre = await recordingsCentre();
  return !!centre && visible.includes(centre.id);
}

/**
 * A token as typed, without what tends to come along when it is copied: spaces
 * and line breaks at either end, and quotes around it.
 */
function cleanToken(raw: string | undefined | null): string {
  return (raw ?? "").trim().replace(/^(["'])(.*)\1$/, "$2").trim();
}

/** Whether the import API has a token to check against. */
export function importApiEnabled(): boolean {
  return cleanToken(process.env.RECORDINGS_IMPORT_TOKEN) !== "";
}

export type TokenCheck = "ok" | "missing" | "malformed" | "wrong";

/**
 * Whether a request carries the import token - and if not, what was wrong, so
 * the sender's error says whether the token never arrived (typically the
 * redirect from the address without www, which drops the header) or arrived
 * and did not match.
 *
 * Expects `Authorization: Bearer <token>`, "Bearer" in any case. Compared as
 * hashes in constant time, so the answer's timing gives nothing away.
 */
export function checkImportToken(authorization: string | null): TokenCheck {
  const header = (authorization ?? "").trim();
  if (!header) return "missing";
  const match = /^bearer\s+(.+)$/i.exec(header);
  if (!match) return "malformed";
  const wanted = cleanToken(process.env.RECORDINGS_IMPORT_TOKEN);
  const hash = (v: string) => createHash("sha256").update(v).digest();
  return wanted !== "" && timingSafeEqual(hash(cleanToken(match[1])), hash(wanted)) ? "ok" : "wrong";
}

export type ImportSource = "upload" | "api";

export type ImportResult = {
  at: string;
  source: ImportSource;
  ok: boolean;
  added: number;
  updated: number;
  skipped: ParsedCsv["skipped"];
  error?: string;
};

/**
 * Brings the portal's recordings in line with a recordings.csv, adding new
 * rows and updating changed ones, matched on the Zoom link. A recording that
 * is not in the file is left alone: students may have paid for it, and it
 * stops showing by itself once Zoom deletes it. So the file can hold just the
 * new classes, or every class so far - either way works.
 */
export async function importRecordingsCsv(csv: string, source: ImportSource): Promise<ImportResult> {
  const at = new Date().toISOString();
  let result: ImportResult;
  try {
    const centre = await recordingsCentre();
    if (!centre) throw new Error(`There is no "${RECORDINGS_CENTRE_NAME}" centre in Master Data.`);

    const parsed = parseRecordingsCsv(csv);
    const subjects = await prisma.subject.findMany({ select: { name: true } });
    const subjectNamed = new Map(subjects.map((s) => [s.name.toLowerCase(), s.name]));

    const skipped = [...parsed.skipped];
    const rows = parsed.rows.flatMap(({ line, ...row }) => {
      const subject = subjectNamed.get(row.subject.toLowerCase());
      if (!subject) {
        skipped.push({ line, reason: `No subject called "${row.subject}" in Master Data.` });
        return [];
      }
      return [{ ...row, subject, centreId: centre.id }];
    });
    skipped.sort((a, b) => a.line - b.line);

    const existing = new Set(
      (
        await prisma.classRecording.findMany({
          where: { shareLink: { in: rows.map((r) => r.shareLink) } },
          select: { shareLink: true },
        })
      ).map((r) => r.shareLink)
    );

    if (rows.length > 0) {
      await prisma.$transaction(
        rows.map(({ shareLink, ...data }) =>
          prisma.classRecording.upsert({
            where: { shareLink },
            create: { shareLink, ...data },
            update: data,
          })
        )
      );
    }

    const added = rows.filter((r) => !existing.has(r.shareLink)).length;
    result = { at, source, ok: true, added, updated: rows.length - added, skipped };
  } catch (e) {
    result = {
      at,
      source,
      ok: false,
      added: 0,
      updated: 0,
      skipped: [],
      error: e instanceof Error ? e.message : String(e),
    };
  }

  await prisma.portalSetting.upsert({
    where: { key: LAST_IMPORT_KEY },
    create: { key: LAST_IMPORT_KEY, value: JSON.stringify(result) },
    update: { value: JSON.stringify(result) },
  });
  return result;
}

export async function lastImport(): Promise<ImportResult | null> {
  const row = await prisma.portalSetting.findUnique({ where: { key: LAST_IMPORT_KEY } });
  if (!row) return null;
  try {
    return JSON.parse(row.value) as ImportResult;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Prices, set by an admin on /admin/recordings.
// ---------------------------------------------------------------------------

const PRICE_KEYS = { latest: "recordings.priceLatest", older: "recordings.priceOlder" } as const;

/** A stored price, or null if it is missing or not a whole number in range. */
function readPrice(value: string | undefined): number | null {
  if (value === undefined) return null;
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 && n <= MAX_RECORDING_PRICE ? n : null;
}

/** What recordings cost right now: the admin's prices, or the defaults. */
export async function getRecordingPrices(): Promise<RecordingPrices> {
  const rows = await prisma.portalSetting.findMany({
    where: { key: { in: [PRICE_KEYS.latest, PRICE_KEYS.older] } },
  });
  const stored = new Map(rows.map((r) => [r.key, r.value]));
  return {
    latest: readPrice(stored.get(PRICE_KEYS.latest)) ?? DEFAULT_RECORDING_PRICES.latest,
    older: readPrice(stored.get(PRICE_KEYS.older)) ?? DEFAULT_RECORDING_PRICES.older,
  };
}

/**
 * Sets both prices. Only exchanges made from now on pay them: each past
 * exchange kept the price it was made at.
 */
export async function saveRecordingPrices(prices: RecordingPrices): Promise<void> {
  await prisma.$transaction(
    (Object.keys(PRICE_KEYS) as (keyof RecordingPrices)[]).map((which) =>
      prisma.portalSetting.upsert({
        where: { key: PRICE_KEYS[which] },
        create: { key: PRICE_KEYS[which], value: String(prices[which]) },
        update: { value: String(prices[which]) },
      })
    )
  );
}

// ---------------------------------------------------------------------------
// On/off switches, set by an admin on /admin/recordings: one for the whole
// feature, and one on each recording. Off hides from every student, paid or
// not; nothing is deleted, so switching back on restores it exactly.
// ---------------------------------------------------------------------------

export async function getRecordingsEnabled(): Promise<boolean> {
  const row = await prisma.portalSetting.findUnique({ where: { key: RECORDINGS_ENABLED_KEY } });
  return recordingsSwitchedOn(row?.value);
}

export async function setRecordingsEnabled(on: boolean): Promise<void> {
  await prisma.portalSetting.upsert({
    where: { key: RECORDINGS_ENABLED_KEY },
    create: { key: RECORDINGS_ENABLED_KEY, value: String(on) },
    update: { value: String(on) },
  });
}

/** Switches one recording on or off. False if there is no such recording. */
export async function setRecordingEnabled(recordingId: string, on: boolean): Promise<boolean> {
  const { count } = await prisma.classRecording.updateMany({
    where: { id: recordingId },
    data: { enabled: on },
  });
  return count === 1;
}

// ---------------------------------------------------------------------------
// What a student sees and buys.
// ---------------------------------------------------------------------------

export type StudentRecording = {
  id: string;
  lesson: string;
  subject: string;
  day: string;
  startTime: string;
  minutes: number;
  deletesOn: string;
  isLatest: boolean;
  cost: number;
  /** Set only once they have exchanged for it, and only while Zoom has it. */
  shareLink: string | null;
  purchased: boolean;
};

type Student = { id: string; centreId: string | null; grade: string | null; subjects: string[] };

async function loadStudent(studentId: string): Promise<Student | null> {
  const user = await prisma.user.findUnique({
    where: { id: studentId },
    select: { id: true, role: true, centreId: true, grade: true, subjects: { select: { subject: true } } },
  });
  if (!user || user.role !== "STUDENT") return null;
  return { id: user.id, centreId: user.centreId, grade: user.grade, subjects: user.subjects.map((s) => s.subject) };
}

/** The recordings of the student's own classes: same centre, form and subject. */
function classesOf(student: Student) {
  if (!student.centreId || !student.grade || student.subjects.length === 0) return null;
  return { centreId: student.centreId, grade: student.grade, subject: { in: student.subjects } };
}

/** The ids of the newest recording of each of the student's classes. */
function latestIds(all: { id: string; subject: string; day: string; startTime: string }[]): Set<string> {
  const newest = new Map<string, (typeof all)[number]>();
  for (const r of all) {
    const best = newest.get(r.subject);
    if (!best || newerFirst(r, best) < 0) newest.set(r.subject, r);
  }
  return new Set([...newest.values()].map((r) => r.id));
}

/**
 * The recordings a student can exchange for or watch today, newest first.
 * Ones Zoom has deleted are left out altogether: there is nothing to watch.
 * So are ones an admin switched off, and with the whole feature switched off
 * there are none - `open` says which, so the page can say so.
 */
export async function recordingsForStudent(
  studentId: string
): Promise<{ recordings: StudentRecording[]; prices: RecordingPrices; open: boolean }> {
  const student = await loadStudent(studentId);
  const classes = student && classesOf(student);
  if (!classes) return { recordings: [], prices: DEFAULT_RECORDING_PRICES, open: true };
  if (!(await getRecordingsEnabled())) return { recordings: [], prices: DEFAULT_RECORDING_PRICES, open: false };

  const [all, prices] = await Promise.all([
    prisma.classRecording.findMany({
      // A recording switched off is as if it did not exist, so the latest of
      // a class is the newest one still on.
      where: { ...classes, enabled: true },
      select: {
        id: true,
        lesson: true,
        subject: true,
        day: true,
        startTime: true,
        minutes: true,
        deletesOn: true,
        shareLink: true,
        purchases: { where: { studentId }, select: { id: true } },
      },
    }),
    getRecordingPrices(),
  ]);
  const latest = latestIds(all);
  const today = dayKey();

  const recordings = all
    .filter((r) => isWatchable(r.deletesOn, today))
    .sort(newerFirst)
    .map((r) => {
      const purchased = r.purchases.length > 0;
      const isLatest = latest.has(r.id);
      return {
        id: r.id,
        lesson: r.lesson,
        subject: r.subject,
        day: r.day,
        startTime: r.startTime,
        minutes: r.minutes,
        deletesOn: r.deletesOn,
        isLatest,
        cost: recordingCost(isLatest, prices),
        shareLink: purchased ? r.shareLink : null,
        purchased,
      };
    });
  return { recordings, prices, open: true };
}

/** An exchange turned down for a reason the student should be told. */
export class RecordingRefused extends Error {}

export type RecordingRefusal = "unavailable" | "closed" | "deleted" | "already" | "cannotAfford";

/**
 * One student exchanging points for one recording. The price is worked out
 * here, at the moment of exchange: 50 if it is still the newest recording of
 * their class, 100 if a newer one has arrived since they loaded the page.
 *
 * Inside one transaction the purchase is written first and the balance read
 * after, so two quick taps cannot both spend the same points: the unique
 * index refuses the second, and an overdrawn balance rolls the first back.
 */
export async function exchangeRecording(
  studentId: string,
  recordingId: string
): Promise<{ ok: true; cost: number; lesson: string } | { ok: false; reason: RecordingRefusal }> {
  const student = await loadStudent(studentId);
  const classes = student && classesOf(student);
  const recording = await prisma.classRecording.findUnique({ where: { id: recordingId } });
  if (
    !classes ||
    !recording ||
    recording.centreId !== classes.centreId ||
    recording.grade !== classes.grade ||
    !classes.subject.in.includes(recording.subject)
  ) {
    return { ok: false, reason: "unavailable" };
  }
  if (!recording.enabled || !(await getRecordingsEnabled())) return { ok: false, reason: "closed" };
  if (!isWatchable(recording.deletesOn, dayKey())) return { ok: false, reason: "deleted" };

  const [siblings, prices] = await Promise.all([
    prisma.classRecording.findMany({
      where: { centreId: recording.centreId, grade: recording.grade, subject: recording.subject, enabled: true },
      select: { id: true, subject: true, day: true, startTime: true },
    }),
    getRecordingPrices(),
  ]);
  const cost = recordingCost(latestIds(siblings).has(recording.id), prices);

  try {
    await prisma.$transaction(async (tx) => {
      const already = await tx.recordingPurchase.findUnique({
        where: { studentId_recordingId: { studentId, recordingId } },
        select: { id: true },
      });
      if (already) throw new RecordingRefused("already");
      await tx.recordingPurchase.create({ data: { studentId, recordingId, cost } });
      const { balance } = await getStudentBalance(studentId, tx);
      if (balance < 0) throw new RecordingRefused("cannotAfford");
    });
  } catch (e) {
    if (e instanceof RecordingRefused) return { ok: false, reason: e.message as RecordingRefusal };
    // Two taps racing past the check: the unique index refuses the second.
    // Through the libsql adapter that arrives as P2039 rather than P2002 -
    // see isDuplicateSubmission in actions/submissions.ts.
    if (
      e instanceof Prisma.PrismaClientKnownRequestError &&
      (e.code === "P2002" || (e.code === "P2039" && /UNIQUE constraint failed/i.test(e.message)))
    ) {
      return { ok: false, reason: "already" };
    }
    throw e;
  }
  return { ok: true, cost, lesson: recording.lesson };
}
