"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { isSuspended, suspendedError } from "@/lib/suspension";
import { getUiLang } from "@/lib/i18n.server";
import { rewardsText } from "@/lib/text/rewards";
import { canManageRecordings, exchangeRecording, syncRecordings } from "@/lib/recordings.server";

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

/** The admin page's "Sync now": the same sync the hourly cron runs. */
export async function syncRecordingsNow(): Promise<{ error?: string; success?: string }> {
  const session = await auth();
  if (!(await canManageRecordings(session))) return { error: "Only the YH Ideal Academy admins can sync recordings." };
  const result = await syncRecordings();
  revalidatePath("/admin/recordings");
  if (!result.ok) return { error: result.error ?? "The sync failed." };
  return {
    success: `Synced: ${result.added} new, ${result.updated} updated${
      result.skipped.length ? `, ${result.skipped.length} skipped` : ""
    }.`,
  };
}
