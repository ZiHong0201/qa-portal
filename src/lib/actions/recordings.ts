"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { isSuspended, suspendedError } from "@/lib/suspension";
import { getUiLang } from "@/lib/i18n.server";
import { rewardsText } from "@/lib/text/rewards";
import { prisma } from "@/lib/prisma";
import { isAdmin } from "@/lib/permissions";
import {
  createUploadKey,
  exchangeRecording,
  importRecordingsCsv,
  recordingCentresFor,
  revokeUploadKey,
  saveRecordingPrices,
  setRecordingEnabled,
  setRecordingsEnabled,
} from "@/lib/recordings.server";
import { MAX_RECORDING_PRICE } from "@/lib/recordings";

export type RecordingExchangeState = { error?: string; success?: string; link?: string };

/** A student spending points to watch one class recording. */
export async function exchangeForRecording(
  recordingId: string,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _prev: RecordingExchangeState,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _formData: FormData
): Promise<RecordingExchangeState> {
  const lang = await getUiLang();
  const t = rewardsText[lang].gift;
  const session = await auth();
  if (!session || session.user.role !== "STUDENT") return { error: t.mustBeStudent };
  if (await isSuspended(session.user.id)) return { error: suspendedError(lang) };

  const result = await exchangeRecording(session.user.id, recordingId);
  if (!result.ok) {
    const why = {
      unavailable: t.recordingUnavailable,
      closed: t.recordingClosed,
      deleted: t.recordingDeleted,
      already: t.recordingAlready,
      cannotAfford: t.recordingCannotAfford,
    }[result.reason];
    return { error: why };
  }

  // The page reloads with the link in place, and the nav with the new balance.
  revalidatePath("/dashboard", "layout");
  return { success: t.recordingExchanged(result.lesson, result.cost) };
}

/**
 * The centre an admin action is for, if this person runs its recordings.
 * Every action below acts on one centre, so a centre's admin can never
 * change another centre's recordings, prices or keys.
 */
async function managedCentre(centreId: unknown): Promise<{ id: string; name: string } | null> {
  if (typeof centreId !== "string") return null;
  const centres = await recordingCentresFor(await auth());
  return centres.find((c) => c.id === centreId) ?? null;
}

const NOT_YOURS = "You do not run recordings for that centre.";
const ADMINS_ONLY = "Only an admin can change that.";

/** managedCentre, for what only an admin may change: prices, the switch. */
async function adminCentre(centreId: unknown): Promise<{ id: string; name: string } | null> {
  return isAdmin(await auth()) ? managedCentre(centreId) : null;
}

function refresh() {
  revalidatePath("/admin/recordings");
  revalidatePath("/dashboard", "layout");
}

/** Biggest CSV the upload form takes - years of classes, far past any real file. */
const MAX_CSV_BYTES = 1_000_000;

/**
 * The admin page's upload: recordings.csv as a file, or its rows pasted in,
 * for the centre the page is showing. The same import the API runs.
 */
export async function uploadRecordingsCsv(
  _prev: { error?: string; success?: string },
  formData: FormData
): Promise<{ error?: string; success?: string }> {
  const centre = await managedCentre(formData.get("centreId"));
  if (!centre) return { error: NOT_YOURS };

  const file = formData.get("file");
  const pasted = formData.get("csv");
  let csv = "";
  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_CSV_BYTES) return { error: "That file is too big to be recordings.csv." };
    csv = await file.text();
  } else if (typeof pasted === "string") {
    csv = pasted;
  }
  if (!csv.trim()) return { error: "Choose recordings.csv, or paste its rows - header line included." };
  if (csv.length > MAX_CSV_BYTES) return { error: "That is too much text to be recordings.csv." };

  const session = await auth();
  const result = await importRecordingsCsv(csv, "upload", {
    centreId: centre.id,
    uploaderId: null,
    by: session?.user.name ?? "an admin",
  });
  refresh();
  if (!result.ok) return { error: result.error ?? "The import failed." };
  return {
    success: `Imported for ${centre.name}: ${result.added} new, ${result.updated} updated${
      result.skipped.length ? `, ${result.skipped.length} skipped` : ""
    }.`,
  };
}

/** The admin page's price form: what a centre's latest and older recordings cost. */
export async function updateRecordingPrices(
  _prev: { error?: string; success?: string },
  formData: FormData
): Promise<{ error?: string; success?: string }> {
  const centre = await adminCentre(formData.get("centreId"));
  if (!centre) return { error: ADMINS_ONLY };

  const read = (key: string) => {
    const raw = formData.get(key);
    const n = typeof raw === "string" && raw.trim() !== "" ? Number(raw) : NaN;
    return Number.isInteger(n) && n >= 0 && n <= MAX_RECORDING_PRICE ? n : null;
  };
  const latest = read("latest");
  const older = read("older");
  if (latest === null || older === null) {
    return { error: `Enter whole numbers of points from 0 to ${MAX_RECORDING_PRICE.toLocaleString("en")}.` };
  }

  await saveRecordingPrices(centre.id, { latest, older });
  refresh();
  return { success: `Saved: latest ${latest} points, older ${older}.` };
}

/**
 * The admin page's switch for a centre's whole feature. Off hides the
 * Recordings page and link from every student there until switched back on.
 */
export async function switchRecordings(centreId: string, on: boolean): Promise<void> {
  const centre = await adminCentre(centreId);
  if (!centre) throw new Error(ADMINS_ONLY);
  await setRecordingsEnabled(centre.id, on);
  refresh();
}

/** The switch on one recording: off hides it from every student. */
export async function switchRecording(recordingId: string, on: boolean): Promise<void> {
  const centres = await recordingCentresFor(await auth());
  if (centres.length === 0) throw new Error(NOT_YOURS);
  await setRecordingEnabled(recordingId, on, centres.map((c) => c.id));
  refresh();
}

export type UploadKeyState = { error?: string; key?: string; teacher?: string };

/**
 * Makes a teacher a new upload key for a centre they teach at, replacing any
 * key they had. The key comes back once, for the admin to pass on: only its
 * hash is kept. A teacher may make one for themself only; an admin, for any
 * teacher at their centre.
 */
export async function makeUploadKey(_prev: UploadKeyState, formData: FormData): Promise<UploadKeyState> {
  const centre = await managedCentre(formData.get("centreId"));
  if (!centre) return { error: NOT_YOURS };
  const teacherId = formData.get("teacherId");
  if (typeof teacherId !== "string" || !teacherId) return { error: "Choose a teacher." };
  const session = await auth();
  const me = session?.user.id;
  if (!isAdmin(session) && teacherId !== me) return { error: "You can only make your own key." };

  const teacher = await prisma.user.findFirst({
    where: {
      id: teacherId,
      role: { in: ["TEACHER", "ADMIN"] },
      teachingCentres: { some: { centreId: centre.id } },
    },
    select: { id: true, name: true },
  });
  if (!teacher) return { error: `That teacher does not work at ${centre.name}.` };

  const key = await createUploadKey(teacher.id, centre.id);
  revalidatePath("/admin/recordings");
  return { key, teacher: teacher.name };
}

/**
 * Stops a key working at once - a partnership ended, or a key was shared. An
 * admin may revoke any key at their centre; a teacher, only their own.
 */
export async function revokeKey(keyId: string): Promise<void> {
  const session = await auth();
  const centres = await recordingCentresFor(session);
  const key = await prisma.recordingUploadKey.findUnique({
    where: { id: keyId },
    select: { centreId: true, teacherId: true },
  });
  if (!key || !centres.some((c) => c.id === key.centreId)) throw new Error(NOT_YOURS);
  const me = session?.user.id;
  if (!isAdmin(session) && key.teacherId !== me) throw new Error("You can only revoke your own key.");
  await revokeUploadKey(keyId);
  revalidatePath("/admin/recordings");
}
