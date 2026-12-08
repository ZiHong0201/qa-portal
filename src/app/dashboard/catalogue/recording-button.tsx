"use client";

import { useActionState } from "react";
import { exchangeForRecording } from "@/lib/actions/recordings";
import { useUiLang } from "@/components/ui-language";
import { rewardsText } from "@/lib/text/rewards";

/**
 * Exchange points for a recording, or - once exchanged - open it. The link
 * comes from the server only after the exchange, so it is never in the page
 * for a student who has not paid.
 */
export function RecordingButton({
  recordingId,
  cost,
  canAfford,
  shareLink,
}: {
  recordingId: string;
  cost: number;
  canAfford: boolean;
  shareLink: string | null;
}) {
  const [state, formAction, pending] = useActionState(exchangeForRecording.bind(null, recordingId), {});
  const t = rewardsText[useUiLang()].gift;

  if (shareLink) {
    return (
      <a
        href={shareLink}
        target="_blank"
        rel="noopener noreferrer"
        className="self-start rounded-md bg-emerald-600 px-3 py-1.5 text-sm whitespace-nowrap text-white hover:bg-emerald-700"
      >
        ▶ {t.watchRecording}
      </a>
    );
  }

  return (
    <form action={formAction} className="flex flex-col items-end gap-1">
      {state.error && <p className="max-w-[14rem] text-right text-xs text-red-700">{state.error}</p>}
      {state.success && <p className="max-w-[14rem] text-right text-xs text-green-700">{state.success}</p>}
      <button
        type="submit"
        disabled={pending || !canAfford || !!state.success}
        className="rounded-md bg-sky-600 px-3 py-1.5 text-sm whitespace-nowrap text-white hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {pending ? t.exchanging : canAfford ? `${t.exchange} · ${t.cost(cost)}` : t.notEnoughPoints}
      </button>
    </form>
  );
}
