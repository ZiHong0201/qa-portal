"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { isSuspended, suspendedError } from "@/lib/suspension";
import { getUiLang } from "@/lib/i18n.server";
import { rewardsText } from "@/lib/text/rewards";
import { canManageRecordings, exchangeRecording, importRecordingsCsv } from "@/lib/recordings.server";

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
