import { createHash, randomBytes, timingSafeEqual } from "crypto";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client";
import type { Session } from "next-auth";
import { FRONT_DOORS } from "@/lib/front-door";
import { isStaff, visibleCentreIds } from "@/lib/permissions";
import { dayKey } from "@/lib/check-in";
import { getStudentBalance } from "@/lib/points";
import {
  goneOn,
  isWatchable,
  lastWatchDay,
  newerFirst,
  parseRecordingsCsv,
  recordingCost,
  DEFAULT_RECORDING_PRICES,
  MAX_RECORDING_PRICE,
  RECORDINGS_ENABLED_KEY,
  recordingsSwitchedOn,
  watchUntilOf,
  addDays,
  DEFAULT_WATCH_DAYS,
  MAX_WATCH_DAYS,
  type ParsedCsv,
  type RecordingPrices,
} from "@/lib/recordings";

// ---------------------------------------------------------------------------
// Bringing recordings in.
//
// recordings.csv arrives one of three ways, all ending in importRecordingsCsv:
//   - an admin uploads or pastes it on /admin/recordings, choosing the centre;
//   - a teacher's program posts it to /api/recordings/import with that
//     teacher's upload key, which files it under the key's centre;
//   - the original sender posts it with the shared RECORDINGS_IMPORT_TOKEN,
//     which files it under YH Ideal Academy, as before there were keys.
// Each teacher in a partnership records on their own Zoom account, so the key
// is what ties a recording to a teacher and a centre.
// ---------------------------------------------------------------------------

/** Where the shared token's recordings go: YH Ideal Academy. */
const SHARED_TOKEN_CENTRE_NAME = FRONT_DOORS.yhidealacademy.centreName;

/**
 * The shared token's centre, found by its name in master data as the front
 * door finds it. Read straight from the table rather than the cached centre
 * list, which needs a page request around it - the import API has none.
 */
async function sharedTokenCentre(): Promise<{ id: string; name: string } | null> {
  const centres = await prisma.centre.findMany({ select: { id: true, name: true } });
  return centres.find((c) => c.name.toLowerCase() === SHARED_TOKEN_CENTRE_NAME.toLowerCase()) ?? null;
}

const LAST_IMPORT_KEY = "recordings.lastImport";

/**
 * The centres whose recordings this person works with: every centre for the
 * super admin, their own for a centre's admin or teacher, none for anyone
 * else. Teachers see and add recordings there; what only an admin may change
 * - prices, the centre's switch, other teachers' keys - is checked on top.
 */
export async function recordingCentresFor(session: Session | null): Promise<{ id: string; name: string }[]> {
  if (!isStaff(session)) return [];
  const visible = await visibleCentreIds(session);
  return prisma.centre.findMany({
    where: visible === null ? {} : { id: { in: visible } },
    orderBy: [{ order: "asc" }, { name: "asc" }],
    select: { id: true, name: true },
  });
}

/** Whether this person works with recordings at any centre at all. */
export async function canManageRecordings(session: Session | null): Promise<boolean> {
  return (await recordingCentresFor(session)).length > 0;
}

/**
 * A token as typed, without what tends to come along when it is copied: spaces
 * and line breaks at either end, and quotes around it.
 */
function cleanToken(raw: string | undefined | null): string {
  return (raw ?? "").trim().replace(/^(["'])(.*)\1$/, "$2").trim();
}

const sha256 = (v: string) => createHash("sha256").update(v).digest();

/** Whether the shared RECORDINGS_IMPORT_TOKEN is set. Teachers' keys work either way. */
export function sharedTokenEnabled(): boolean {
  return cleanToken(process.env.RECORDINGS_IMPORT_TOKEN) !== "";
}

/** Who sent an import, and so where its recordings go. */
export type ImportSender = {
  centreId: string;
  /** The teacher whose key it was; null for the shared token or an admin upload. */
  uploaderId: string | null;
  /** For the last-import line on the admin page. */
  by: string;
};

/**
 * Who a request to the import API is from - a teacher's key or the shared
 * token - or what was wrong, so the sender's error says whether the token
 * never arrived (typically the redirect from the address without www, which
 * drops the header) or arrived and matched nothing.
 *
 * Expects `Authorization: Bearer <key>`, "Bearer" in any case. Keys are
 * looked up by their hash; the shared token is compared as a hash in
 * constant time, so the answer's timing gives nothing away.
 */
export async function importSenderFor(
  authorization: string | null
): Promise<{ ok: true; sender: ImportSender } | { ok: false; why: "missing" | "malformed" | "wrong" | "noCentre" }> {
  const header = (authorization ?? "").trim();
  if (!header) return { ok: false, why: "missing" };
  const match = /^bearer\s+(.+)$/i.exec(header);
  if (!match) return { ok: false, why: "malformed" };
  const given = cleanToken(match[1]);

  const key = await prisma.recordingUploadKey.findUnique({
    where: { tokenHash: sha256(given).toString("hex") },
    select: { id: true, revokedAt: true, centreId: true, teacher: { select: { id: true, name: true } } },
  });
  if (key && !key.revokedAt) {
    await prisma.recordingUploadKey.update({ where: { id: key.id }, data: { lastUsedAt: new Date() } });
    return { ok: true, sender: { centreId: key.centreId, uploaderId: key.teacher.id, by: key.teacher.name } };
  }

  const shared = cleanToken(process.env.RECORDINGS_IMPORT_TOKEN);
  if (shared !== "" && timingSafeEqual(sha256(given), sha256(shared))) {
    const centre = await sharedTokenCentre();
    if (!centre) return { ok: false, why: "noCentre" };
    return { ok: true, sender: { centreId: centre.id, uploaderId: null, by: "shared token" } };
  }
  return { ok: false, why: "wrong" };
}

export type ImportSource = "upload" | "api";

export type ImportResult = {
  at: string;
  source: ImportSource;
  /** Who sent it, and the centre it went to. */
  by?: string;
  centre?: string;
  ok: boolean;
  added: number;
  updated: number;
  skipped: ParsedCsv["skipped"];
  error?: string;
};

/**
 * Brings the portal's recordings in line with a recordings.csv for one
 * centre, adding new rows and updating changed ones, matched on the Zoom
 * link. A recording that is not in the file is left alone: students may have
 * paid for it, and it stops showing by itself once Zoom deletes it. So the
 * file can hold just the new classes, or every class so far.
 *
 * A row whose link is already filed under a different centre is skipped
 * rather than moved, so one centre's sender can never take over another's.
 */
export async function importRecordingsCsv(
  csv: string,
  source: ImportSource,
  sender: ImportSender
): Promise<ImportResult> {
  const at = new Date().toISOString();
  let result: ImportResult;
  let centreName: string | undefined;
  try {
    const centre = await prisma.centre.findUnique({ where: { id: sender.centreId }, select: { id: true, name: true } });
    if (!centre) throw new Error("That centre no longer exists.");
    centreName = centre.name;

    const parsed = parseRecordingsCsv(csv);
    const subjects = await prisma.subject.findMany({ select: { name: true } });
    const subjectNamed = new Map(subjects.map((s) => [s.name.toLowerCase(), s.name]));
    const existing = new Map(
      (
        await prisma.classRecording.findMany({
          where: { shareLink: { in: parsed.rows.map((r) => r.shareLink) } },
          select: { shareLink: true, centreId: true },
        })
      ).map((r) => [r.shareLink, r.centreId])
    );

    const skipped = [...parsed.skipped];
    const rows = parsed.rows.flatMap(({ line, ...row }) => {
      const subject = subjectNamed.get(row.subject.toLowerCase());
      if (!subject) {
        skipped.push({ line, reason: `No subject called "${row.subject}" in Master Data.` });
        return [];
      }
      const owner = existing.get(row.shareLink);
      if (owner && owner !== centre.id) {
        skipped.push({ line, reason: "This Zoom link is already filed under another centre." });
        return [];
      }
      return [{ ...row, subject, centreId: centre.id }];
    });
    skipped.sort((a, b) => a.line - b.line);

    if (rows.length > 0) {
      await prisma.$transaction(
        rows.map(({ shareLink, ...data }) =>
          prisma.classRecording.upsert({
            where: { shareLink },
            // Only a new recording records its sender: a later re-send by the
            // shared token or an admin does not wipe out who first sent it.
            create: { shareLink, ...data, uploadedById: sender.uploaderId },
            update: data,
          })
        )
      );
    }

    const added = rows.filter((r) => !existing.has(r.shareLink)).length;
    result = { at, source, by: sender.by, centre: centreName, ok: true, added, updated: rows.length - added, skipped };
  } catch (e) {
    result = {
      at,
      source,
      by: sender.by,
      centre: centreName,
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
// Teachers' upload keys, made and revoked by an admin on /admin/recordings.
// ---------------------------------------------------------------------------

/**
 * A new key for a teacher, for recordings at one centre. Any key they already
 * had is revoked, so a teacher holds one working key and a lost one is
 * replaced by simply making another. Returns the key itself - the only time
 * it exists outside the sender: only its hash is stored.
 */
export async function createUploadKey(teacherId: string, centreId: string): Promise<string> {
  const key = `rec_${randomBytes(24).toString("base64url")}`;
  await prisma.$transaction([
    prisma.recordingUploadKey.updateMany({
      where: { teacherId, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
    prisma.recordingUploadKey.create({
      data: { teacherId, centreId, tokenHash: sha256(key).toString("hex"), hint: key.slice(-4) },
    }),
  ]);
  return key;
}

/** Revokes one key. False if there is no such key still working. */
export async function revokeUploadKey(keyId: string): Promise<boolean> {
  const { count } = await prisma.recordingUploadKey.updateMany({
    where: { id: keyId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  return count === 1;
}

// ---------------------------------------------------------------------------
// Each centre's settings, set by its admin on /admin/recordings: what
// recordings cost, and whether students see them at all. Kept per centre, so
// one centre's admin never changes another's. Each falls back to the value
// saved before settings were per centre, then to the default.
// ---------------------------------------------------------------------------

const PRICE_KEYS = { latest: "recordings.priceLatest", older: "recordings.priceOlder" } as const;

/** A setting's own key for one centre. */
const forCentre = (key: string, centreId: string) => `${key}:${centreId}`;

/** The centre's value for each key, or the old portal-wide one, in one query. */
async function centreSettings(centreId: string, keys: string[]): Promise<Map<string, string>> {
  const rows = await prisma.portalSetting.findMany({
    where: { key: { in: keys.flatMap((k) => [k, forCentre(k, centreId)]) } },
  });
  const stored = new Map(rows.map((r) => [r.key, r.value]));
  return new Map(
    keys.flatMap((k) => {
      const value = stored.get(forCentre(k, centreId)) ?? stored.get(k);
      return value === undefined ? [] : [[k, value] as [string, string]];
    })
  );
}

async function saveCentreSettings(centreId: string, values: Record<string, string>): Promise<void> {
  await prisma.$transaction(
    Object.entries(values).map(([k, value]) =>
      prisma.portalSetting.upsert({
        where: { key: forCentre(k, centreId) },
        create: { key: forCentre(k, centreId), value },
        update: { value },
      })
    )
  );
}

/** A stored price, or null if it is missing or not a whole number in range. */
function readPrice(value: string | undefined): number | null {
  if (value === undefined) return null;
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 && n <= MAX_RECORDING_PRICE ? n : null;
}

/** What a centre's recordings cost right now: its admin's prices, or the defaults. */
export async function getRecordingPrices(centreId: string): Promise<RecordingPrices> {
  const stored = await centreSettings(centreId, [PRICE_KEYS.latest, PRICE_KEYS.older]);
  return {
    latest: readPrice(stored.get(PRICE_KEYS.latest)) ?? DEFAULT_RECORDING_PRICES.latest,
    older: readPrice(stored.get(PRICE_KEYS.older)) ?? DEFAULT_RECORDING_PRICES.older,
  };
}

/**
 * Sets both of a centre's prices. Only exchanges made from now on pay them:
 * each past exchange kept the price it was made at.
 */
export async function saveRecordingPrices(centreId: string, prices: RecordingPrices): Promise<void> {
  await saveCentreSettings(centreId, {
    [PRICE_KEYS.latest]: String(prices.latest),
    [PRICE_KEYS.older]: String(prices.older),
  });
}

// How many days a student has to watch after an exchange. Kept on each
// exchange as its due date, so a new number applies from then on.
const WATCH_DAYS_KEY = "recordings.watchDays";

export async function getWatchDays(centreId: string): Promise<number> {
  const n = Number((await centreSettings(centreId, [WATCH_DAYS_KEY])).get(WATCH_DAYS_KEY));
  return Number.isInteger(n) && n >= 1 && n <= MAX_WATCH_DAYS ? n : DEFAULT_WATCH_DAYS;
}

export async function saveWatchDays(centreId: string, days: number): Promise<void> {
  await saveCentreSettings(centreId, { [WATCH_DAYS_KEY]: String(days) });
}

// Students at the centre whose recordings cost nothing - a test account, say.
const FREE_STUDENTS_KEY = "recordings.freeStudents";

async function freeStudentIds(centreId: string): Promise<string[]> {
  const raw = (await centreSettings(centreId, [FREE_STUDENTS_KEY])).get(FREE_STUDENTS_KEY);
  try {
    const ids: unknown = JSON.parse(raw ?? "[]");
    return Array.isArray(ids) ? ids.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

export async function getFreeStudents(centreId: string): Promise<{ id: string; name: string; email: string }[]> {
  const ids = await freeStudentIds(centreId);
  if (ids.length === 0) return [];
  return prisma.user.findMany({
    where: { id: { in: ids }, role: "STUDENT", centreId },
    orderBy: { name: "asc" },
    select: { id: true, name: true, email: true },
  });
}

/** Makes recordings free for one of the centre's students, by login email, or null if there is none. */
export async function addFreeStudent(centreId: string, email: string): Promise<{ id: string; name: string } | null> {
  const student = await prisma.user.findFirst({
    where: { email, role: "STUDENT", centreId },
    select: { id: true, name: true },
  });
  if (!student) return null;
  const ids = await freeStudentIds(centreId);
  await saveCentreSettings(centreId, { [FREE_STUDENTS_KEY]: JSON.stringify([...new Set([...ids, student.id])]) });
  return student;
}

export async function removeFreeStudent(centreId: string, studentId: string): Promise<void> {
  const ids = await freeStudentIds(centreId);
  await saveCentreSettings(centreId, { [FREE_STUDENTS_KEY]: JSON.stringify(ids.filter((id) => id !== studentId)) });
}

// On/off: one switch for a centre's whole feature, and one on each recording.
// Off hides from every student, paid or not; nothing is deleted, so switching
// back on restores it exactly.

export async function getRecordingsEnabled(centreId: string): Promise<boolean> {
  const stored = await centreSettings(centreId, [RECORDINGS_ENABLED_KEY]);
  return recordingsSwitchedOn(stored.get(RECORDINGS_ENABLED_KEY));
}

export async function setRecordingsEnabled(centreId: string, on: boolean): Promise<void> {
  await saveCentreSettings(centreId, { [RECORDINGS_ENABLED_KEY]: String(on) });
}

/**
 * Switches one recording on or off, if it belongs to one of `centreIds`.
 * False if there is no such recording there.
 */
export async function setRecordingEnabled(recordingId: string, on: boolean, centreIds: string[]): Promise<boolean> {
  const { count } = await prisma.classRecording.updateMany({
    where: { id: recordingId, centreId: { in: centreIds } },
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
  /** The last day they can watch it - for one not exchanged for yet, if they did so today. */
  watchUntil: string;
  /** Exchanged for, and that day has passed. */
  ended: boolean;
  isLatest: boolean;
  cost: number;
  /**
   * Set only once they have exchanged for it, only while they may watch it, and
   * only when it is not played in the portal.
   */
  shareLink: string | null;
  /** Watched in the portal's player, at /dashboard/recordings/<id>. */
  inPortal: boolean;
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
): Promise<{ recordings: StudentRecording[]; prices: RecordingPrices; free: boolean; open: boolean }> {
  const student = await loadStudent(studentId);
  const classes = student && classesOf(student);
  const none = { recordings: [], prices: DEFAULT_RECORDING_PRICES, free: false };
  if (!classes) return { ...none, open: true };
  if (!(await getRecordingsEnabled(classes.centreId))) return { ...none, open: false };

  const [all, prices, days, freeIds] = await Promise.all([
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
        driveFileId: true,
        purchases: { where: { studentId }, select: { watchUntil: true, createdAt: true } },
      },
    }),
    getRecordingPrices(classes.centreId),
    getWatchDays(classes.centreId),
    freeStudentIds(classes.centreId),
  ]);
  const free = freeIds.includes(studentId);
  const latest = latestIds(all);
  const today = dayKey();

  const recordings = all
    .map((r) => {
      const [mine] = r.purchases;
      const due = mine ? watchUntilOf({ watchUntil: mine.watchUntil, day: dayKey(mine.createdAt) }) : addDays(today, days);
      return { ...r, purchased: !!mine, watchUntil: lastWatchDay(r, due) };
    })
    // Still on offer, or theirs to watch for a while yet.
    .filter((r) => isWatchable(goneOn(r), today) || (r.purchased && today <= r.watchUntil))
    .sort(newerFirst)
    .map((r) => {
      const { purchased, watchUntil } = r;
      const ended = purchased && today > watchUntil;
      const isLatest = latest.has(r.id);
      return {
        id: r.id,
        lesson: r.lesson,
        subject: r.subject,
        day: r.day,
        startTime: r.startTime,
        minutes: r.minutes,
        watchUntil,
        ended,
        isLatest,
        cost: free ? 0 : recordingCost(isLatest, prices),
        shareLink: purchased && !ended && !r.driveFileId ? r.shareLink : null,
        inPortal: r.driveFileId !== null,
        purchased,
      };
    });
  return { recordings, prices, free, open: true };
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
  if (!recording.enabled || !(await getRecordingsEnabled(recording.centreId))) return { ok: false, reason: "closed" };
  if (!isWatchable(goneOn(recording), dayKey())) return { ok: false, reason: "deleted" };

  const [siblings, prices, days, freeIds] = await Promise.all([
    prisma.classRecording.findMany({
      where: { centreId: recording.centreId, grade: recording.grade, subject: recording.subject, enabled: true },
      select: { id: true, subject: true, day: true, startTime: true },
    }),
    getRecordingPrices(recording.centreId),
    getWatchDays(recording.centreId),
    freeStudentIds(recording.centreId),
  ]);
  const cost = freeIds.includes(studentId) ? 0 : recordingCost(latestIds(siblings).has(recording.id), prices);
  const watchUntil = addDays(dayKey(), days);

  try {
    await prisma.$transaction(async (tx) => {
      const already = await tx.recordingPurchase.findUnique({
        where: { studentId_recordingId: { studentId, recordingId } },
        select: { id: true },
      });
      if (already) throw new RecordingRefused("already");
      await tx.recordingPurchase.create({ data: { studentId, recordingId, cost, watchUntil } });
      if (cost === 0) return;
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

// ---------------------------------------------------------------------------
// The portal's own player, for recordings with a Drive video.
//
// Drive's player only plays on another site if the file is open to anyone with
// the link, so the link is kept out of the page: the player's frame points at
// /api/recordings/<id>/video, which checks who is asking each time and only
// then sends the frame on to Drive.
// ---------------------------------------------------------------------------

export type PortalVideo = { id: string; lesson: string; subject: string; day: string; driveFileId: string };

/**
 * The video, if this student may watch it now: they exchanged for it, their
 * due date has not passed, and it is still switched on for their centre.
 */
export async function videoForStudent(studentId: string, recordingId: string): Promise<PortalVideo | null> {
  const r = await prisma.classRecording.findFirst({
    where: { id: recordingId, enabled: true, driveFileId: { not: null } },
    include: { purchases: { where: { studentId } } },
  });
  const mine = r?.purchases[0];
  if (!r?.driveFileId || !mine) return null;
  if (dayKey() > watchUntilOf({ watchUntil: mine.watchUntil, day: dayKey(mine.createdAt) })) return null;
  // Their own class still: a student who changed centre or form loses it here
  // as they do on the list.
  const student = await loadStudent(studentId);
  const classes = student && classesOf(student);
  if (!classes || classes.centreId !== r.centreId || classes.grade !== r.grade || !classes.subject.in.includes(r.subject)) {
    return null;
  }
  if (!(await getRecordingsEnabled(r.centreId))) return null;
  return { id: r.id, lesson: r.lesson, subject: r.subject, day: r.day, driveFileId: r.driveFileId };
}

/** One recording at these centres, with who exchanged for it, for its admin page. */
export async function recordingWithExchanges(session: Session | null, recordingId: string) {
  const centres = await recordingCentresFor(session);
  if (centres.length === 0) return null;
  const r = await prisma.classRecording.findFirst({
    where: { id: recordingId, centreId: { in: centres.map((c) => c.id) } },
    select: {
      id: true,
      lesson: true,
      centreId: true,
      purchases: {
        orderBy: { createdAt: "desc" },
        select: { id: true, watchUntil: true, createdAt: true, student: { select: { name: true } } },
      },
    },
  });
  if (!r) return null;
  return {
    ...r,
    purchases: r.purchases.map((p) => {
      const day = dayKey(p.createdAt);
      return { id: p.id, student: p.student.name, day, watchUntil: watchUntilOf({ watchUntil: p.watchUntil, day }) };
    }),
  };
}

/** Moves one exchange's due date. Null if it is not at `centreIds`. */
export async function setWatchUntil(purchaseId: string, day: string, centreIds: string[]) {
  const p = await prisma.recordingPurchase.findFirst({
    where: { id: purchaseId, recording: { centreId: { in: centreIds } } },
    select: { recordingId: true, student: { select: { name: true } }, recording: { select: { lesson: true } } },
  });
  if (!p) return null;
  await prisma.recordingPurchase.update({ where: { id: purchaseId }, data: { watchUntil: day } });
  return { recordingId: p.recordingId, student: p.student.name, lesson: p.recording.lesson };
}

/** The video for staff trying the player out, at one of their own centres. */
export async function videoForStaff(session: Session | null, recordingId: string): Promise<PortalVideo | null> {
  const centres = await recordingCentresFor(session);
  if (centres.length === 0) return null;
  const r = await prisma.classRecording.findFirst({
    where: { id: recordingId, centreId: { in: centres.map((c) => c.id) }, driveFileId: { not: null } },
    select: { id: true, lesson: true, subject: true, day: true, driveFileId: true },
  });
  return r?.driveFileId ? { ...r, driveFileId: r.driveFileId } : null;
}

/** Sets or clears one recording's Drive video. False if it is not at `centreIds`. */
export async function setDriveVideo(recordingId: string, fileId: string | null, centreIds: string[]): Promise<boolean> {
  const { count } = await prisma.classRecording.updateMany({
    where: { id: recordingId, centreId: { in: centreIds } },
    data: { driveFileId: fileId },
  });
  return count === 1;
}

const DRIVE_TIMEOUT_MS = 8000;

/**
 * What a visitor who is not signed in to Google can do with a Drive file: open
 * it, and download it. Null where Drive's answer could not be read.
 */
export async function checkDriveFile(fileId: string): Promise<{ opens: boolean | null; downloads: boolean | null }> {
  const ask = (url: string) =>
    fetch(url, {
      redirect: "manual",
      cache: "no-store",
      headers: { "Accept-Language": "en" },
      signal: AbortSignal.timeout(DRIVE_TIMEOUT_MS),
    });

  let opens: boolean | null = null;
  try {
    const res = await ask(drivePreviewUrl(fileId));
    await res.body?.cancel();
    if (res.status === 200) opens = true;
    // A private file asks the visitor to sign in; a wrong id is not found.
    else if (res.status === 404 || res.status === 401 || res.status === 403) opens = false;
    else if ((res.headers.get("location") ?? "").includes("accounts.google.com")) opens = false;
  } catch {}
  if (opens === false) return { opens, downloads: null };

  let downloads: boolean | null = null;
  try {
    const res = await ask(`https://drive.usercontent.google.com/download?id=${fileId}&export=download`);
    if (res.headers.get("content-disposition")?.startsWith("attachment")) {
      await res.body?.cancel();
      downloads = true;
    } else if ((res.headers.get("content-type") ?? "").includes("text/html")) {
      const page = await res.text();
      if (/given you permission to download|Can.{1,6}t download file/i.test(page)) downloads = false;
      else if (/Download anyway|Virus scan warning/i.test(page)) downloads = true;
    } else {
      await res.body?.cancel();
    }
  } catch {}
  return { opens, downloads };
}

/** Drive's own player for a file, made to sit in another page. */
export function drivePreviewUrl(fileId: string): string {
  return `https://drive.google.com/file/d/${fileId}/preview`;
}
