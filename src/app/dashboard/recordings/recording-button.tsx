"use client";

import Link from "next/link";
import { useActionState } from "react";
import { exchangeForRecording } from "@/lib/actions/recordings";
import { useUiLang } from "@/components/ui-language";
import { rewardsText } from "@/lib/text/rewards";

/**
 * Exchange points for a recording, or - once exchanged - open it: in the
 * portal's player, or in Zoom. A Zoom link comes from the server only after
 * the exchange, so it is never in the page for a student who has not paid.
 */
export function RecordingButton({
  recordingId,
  cost,
  canAfford,
  watch,
}: {
  recordingId: string;
  cost: number;
  canAfford: boolean;
  /** Where to watch it: a page of the portal, or its Zoom link. Null until exchanged for. */
  watch: { href: string } | { zoom: string } | null;
}) {
  const [state, formAction, pending] = useActionState(exchangeForRecording, {});
  const t = rewardsText[useUiLang()].gift;

  if (watch) {
    const look =
      "self-start rounded-md bg-emerald-600 px-3 py-1.5 text-sm whitespace-nowrap text-white hover:bg-emerald-700";
    return "href" in watch ? (
      <Link href={watch.href} className={look}>
        ▶ {t.watchRecording}
      </Link>
    ) : (
      <a href={watch.zoom} target="_blank" rel="noopener noreferrer" className={look}>
        ▶ {t.watchRecording}
      </a>
    );
  }

  return (
    <form action={formAction} className="flex flex-col items-end gap-1">
      {/* A field rather than .bind(): with a bound action, a form sent before
          the page's script has loaded kept the server rendering for ever. */}
      <input type="hidden" name="recordingId" value={recordingId} />
      {state.error && <p className="max-w-[14rem] text-right text-xs text-red-700">{state.error}</p>}
      {state.success && <p className="max-w-[14rem] text-right text-xs text-green-700">{state.success}</p>}
      <button
        type="submit"
        disabled={pending || !canAfford || !!state.success}
        className="rounded-md bg-sky-600 px-3 py-1.5 text-sm whitespace-nowrap text-white hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {pending ? t.exchanging : cost === 0 ? t.freeExchange : canAfford ? `${t.exchange} · ${t.cost(cost)}` : t.notEnoughPoints}
      </button>
    </form>
  );
}
