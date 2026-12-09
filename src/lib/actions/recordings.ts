"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { isSuspended, suspendedError } from "@/lib/suspension";
import { getUiLang } from "@/lib/i18n.server";
import { rewardsText } from "@/lib/text/rewards";
import {
  canManageRecordings,
  exchangeRecording,
  importRecordingsCsv,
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

/** Biggest CSV the upload form takes - years of classes, far past any real file. */
const MAX_CSV_BYTES = 1_000_000;

/**
 * The admin page's upload: recordings.csv as a file, or its rows pasted in.
 * The same import the API runs.
 */
export async function uploadRecordingsCsv(
  _prev: { error?: string; success?: string },
  formData: FormData
): Promise<{ error?: string; success?: string }> {
  const session = await auth();
  if (!(await canManageRecordings(session))) {
    return { error: "Only the YH Ideal Academy admins can add recordings." };
  }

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

  const result = await importRecordingsCsv(csv, "upload");
  revalidatePath("/admin/recordings");
  revalidatePath("/dashboard", "layout");
  if (!result.ok) return { error: result.error ?? "The import failed." };
  return {
    success: `Imported: ${result.added} new, ${result.updated} updated${
      result.skipped.length ? `, ${result.skipped.length} skipped` : ""
    }.`,
  };
}

/** The admin page's price form: what the latest and older recordings cost. */
export async function updateRecordingPrices(
  _prev: { error?: string; success?: string },
  formData: FormData
): Promise<{ error?: string; success?: string }> {
  const session = await auth();
  if (!(await canManageRecordings(session))) {
    return { error: "Only the YH Ideal Academy admins can change recording prices." };
  }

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

  await saveRecordingPrices({ latest, older });
  revalidatePath("/admin/recordings");
  revalidatePath("/dashboard", "layout");
  return { success: `Saved: latest ${latest} points, older ${older}.` };
}

/**
 * The admin page's switch for the whole feature. Off hides the Recordings
 * page and link from every student until it is switched back on.
 */
export async function switchRecordings(on: boolean): Promise<void> {
  const session = await auth();
  if (!(await canManageRecordings(session))) throw new Error("Forbidden");
  await setRecordingsEnabled(on);
  revalidatePath("/admin/recordings");
  revalidatePath("/dashboard", "layout");
}

/** The switch on one recording: off hides it from every student. */
export async function switchRecording(recordingId: string, on: boolean): Promise<void> {
  const session = await auth();
  if (!(await canManageRecordings(session))) throw new Error("Forbidden");
  await setRecordingEnabled(recordingId, on);
  revalidatePath("/admin/recordings");
  revalidatePath("/dashboard", "layout");
}
