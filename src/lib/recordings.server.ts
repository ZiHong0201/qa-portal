import { createSign } from "crypto";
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
  type ParsedCsv,
} from "@/lib/recordings";

// ---------------------------------------------------------------------------
// Reading recordings.csv from Google Drive.
//
// The portal signs in to Google as a service account - a robot Google account
// that sees only the files shared with it - and downloads the CSV. Nobody
// else can reach the file through the portal, and nothing has to be made
// public: a public CSV of share links would let anyone skip the exchange.
//
// Set in Vercel:
//   GOOGLE_SERVICE_ACCOUNT_JSON  the key file Google gives you, pasted whole
//   RECORDINGS_CSV_FILE_ID       the file's id, from its Drive address
// ---------------------------------------------------------------------------

/** Every recording in the Drive file belongs to this centre: YH Ideal Academy. */
const RECORDINGS_CENTRE_NAME = FRONT_DOORS.yhidealacademy.centreName;

/**
 * The recordings' centre, found by its name in master data as the front door
 * finds it. Read straight from the table rather than the cached centre list,
 * which needs a page request around it - the hourly cron has none.
 */
export async function recordingsCentre(): Promise<{ id: string; name: string } | null> {
  const centres = await prisma.centre.findMany({ select: { id: true, name: true } });
  return centres.find((c) => c.name.toLowerCase() === RECORDINGS_CENTRE_NAME.toLowerCase()) ?? null;
}

export const LAST_SYNC_KEY = "recordings.lastSync";

type ServiceAccount = { client_email: string; private_key: string };

function serviceAccount(): ServiceAccount | null {
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<ServiceAccount>;
    if (!parsed.client_email || !parsed.private_key) return null;
    return { client_email: parsed.client_email, private_key: parsed.private_key };
  } catch {
    return null;
  }
}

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

/** What is missing before the sync can run, for the admin page; empty when ready. */
export function syncSetupProblems(): string[] {
  const problems: string[] = [];
  if (!process.env.GOOGLE_SERVICE_ACCOUNT_JSON) problems.push("GOOGLE_SERVICE_ACCOUNT_JSON is not set.");
  else if (!serviceAccount()) problems.push("GOOGLE_SERVICE_ACCOUNT_JSON is not a valid service account key.");
  if (!process.env.RECORDINGS_CSV_FILE_ID) problems.push("RECORDINGS_CSV_FILE_ID is not set.");
  return problems;
}

/** The service account's email, which the CSV has to be shared with. */
export function serviceAccountEmail(): string | null {
  return serviceAccount()?.client_email ?? null;
}

const b64url = (data: string | Buffer) => Buffer.from(data).toString("base64url");

/** A short-lived Drive access token, by Google's signed-JWT exchange. */
async function driveAccessToken(account: ServiceAccount): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = b64url(
    JSON.stringify({
      iss: account.client_email,
      scope: "https://www.googleapis.com/auth/drive.readonly",
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 600,
    })
  );
  const signer = createSign("RSA-SHA256");
  signer.update(`${header}.${claims}`);
  const signature = signer.sign(account.private_key.replace(/\\n/g, "\n")).toString("base64url");

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${header}.${claims}.${signature}`,
    }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Google sign-in failed (${res.status}). Check the service account key.`);
  const body = (await res.json()) as { access_token?: string };
  if (!body.access_token) throw new Error("Google sign-in returned no token.");
  return body.access_token;
}

async function downloadCsv(): Promise<string> {
  const account = serviceAccount();
  const fileId = process.env.RECORDINGS_CSV_FILE_ID;
  if (!account || !fileId) throw new Error(syncSetupProblems().join(" "));

  const token = await driveAccessToken(account);
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true`,
    { headers: { authorization: `Bearer ${token}` }, cache: "no-store" }
  );
  if (res.status === 404) {
    throw new Error(`Drive cannot find the CSV. Share it with ${account.client_email} (Viewer).`);
  }
  if (!res.ok) throw new Error(`Drive refused the download (${res.status}).`);
  return res.text();
}

export type SyncResult = {
  at: string;
  ok: boolean;
  added: number;
  updated: number;
  skipped: ParsedCsv["skipped"];
  error?: string;
};

/**
 * Brings the portal's recordings in line with the CSV, adding new rows and
 * updating changed ones, matched on the Zoom link. A row that later drops out
 * of the CSV is kept: students may have paid for it, and it stops showing by
 * itself once Zoom deletes it.
 *
 * `csv` is for tests; the cron and the admin button download the real file.
 */
export async function syncRecordings(csv?: string): Promise<SyncResult> {
  const at = new Date().toISOString();
  let result: SyncResult;
  try {
    const centre = await recordingsCentre();
    if (!centre) throw new Error(`There is no "${RECORDINGS_CENTRE_NAME}" centre in Master Data.`);

    const parsed = parseRecordingsCsv(csv ?? (await downloadCsv()));
    const subjects = await prisma.subject.findMany({ select: { name: true } });
    const subjectNamed = new Map(subjects.map((s) => [s.name.toLowerCase(), s.name]));

    const skipped = [...parsed.skipped];
    const rows = parsed.rows.flatMap((row, i) => {
      const subject = subjectNamed.get(row.subject.toLowerCase());
      if (!subject) {
        skipped.push({ line: i + 2, reason: `No subject called "${row.subject}" in Master Data.` });
        return [];
      }
      return [{ ...row, subject, centreId: centre.id }];
    });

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
    result = { at, ok: true, added, updated: rows.length - added, skipped };
  } catch (e) {
    result = { at, ok: false, added: 0, updated: 0, skipped: [], error: e instanceof Error ? e.message : String(e) };
  }

  await prisma.portalSetting.upsert({
    where: { key: LAST_SYNC_KEY },
    create: { key: LAST_SYNC_KEY, value: JSON.stringify(result) },
    update: { value: JSON.stringify(result) },
  });
  return result;
}

export async function lastSync(): Promise<SyncResult | null> {
  const row = await prisma.portalSetting.findUnique({ where: { key: LAST_SYNC_KEY } });
  if (!row) return null;
  try {
    return JSON.parse(row.value) as SyncResult;
  } catch {
    return null;
  }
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
 */
export async function recordingsForStudent(studentId: string): Promise<StudentRecording[]> {
  const student = await loadStudent(studentId);
  const classes = student && classesOf(student);
  if (!classes) return [];

  const all = await prisma.classRecording.findMany({
    where: classes,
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
  });
  const latest = latestIds(all);
  const today = dayKey();

  return all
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
        cost: recordingCost(isLatest),
        shareLink: purchased ? r.shareLink : null,
        purchased,
      };
    });
}

/** An exchange turned down for a reason the student should be told. */
export class RecordingRefused extends Error {}

export type RecordingRefusal = "unavailable" | "deleted" | "already" | "cannotAfford";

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
  if (!isWatchable(recording.deletesOn, dayKey())) return { ok: false, reason: "deleted" };

  const siblings = await prisma.classRecording.findMany({
    where: { centreId: recording.centreId, grade: recording.grade, subject: recording.subject },
    select: { id: true, subject: true, day: true, startTime: true },
  });
  const cost = recordingCost(latestIds(siblings).has(recording.id));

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
