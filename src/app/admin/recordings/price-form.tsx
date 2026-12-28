"use client";

import { useActionState } from "react";
import { updateRecordingPrices } from "@/lib/actions/recordings";
import { MAX_RECORDING_PRICE, MAX_WATCH_DAYS, type RecordingPrices } from "@/lib/recordings";

/** What the latest and older recordings cost, in points, and how long an exchange lasts. */
export function PriceForm({ prices, days, centreId }: { prices: RecordingPrices; days: number; centreId: string }) {
  const [state, formAction, pending] = useActionState(updateRecordingPrices, {});
  const field = (name: keyof RecordingPrices, label: string, hint: string) => (
    <label className="flex flex-col gap-1 text-sm">
      <span className="font-medium">{label}</span>
      <span className="flex items-center gap-2">
        <input
          type="number"
          name={name}
          min={0}
          max={MAX_RECORDING_PRICE}
          step={1}
          required
          defaultValue={prices[name]}
          className="w-28 rounded-md border border-gray-300 px-3 py-1.5"
        />
        <span className="text-gray-500">points</span>
      </span>
      <span className="text-xs text-gray-500">{hint}</span>
    </label>
  );

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <input type="hidden" name="centreId" value={centreId} />
      <div className="flex flex-wrap gap-6">
        {field("latest", "Latest recording", "The newest class of each form and subject.")}
        {field("older", "Older recordings", "Every earlier class.")}
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Due date</span>
          <span className="flex items-center gap-2">
            <input
              type="number"
              name="days"
              min={1}
              max={MAX_WATCH_DAYS}
              step={1}
              required
              defaultValue={days}
              className="w-20 rounded-md border border-gray-300 px-3 py-1.5"
            />
            <span className="text-gray-500">days after the exchange</span>
          </span>
          <span className="text-xs text-gray-500">The last day a student can watch.</span>
        </label>
      </div>
      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-sky-600 px-3 py-1.5 text-sm text-white hover:bg-sky-700 disabled:opacity-50"
        >
          {pending ? "Saving…" : "Save"}
        </button>
        {state.error && <p className="text-xs text-rose-700">{state.error}</p>}
        {state.success && <p className="text-xs text-green-700">{state.success}</p>}
      </div>
      <p className="text-xs text-gray-500">
        New prices and days apply to exchanges from now on. To move one student&apos;s due date, press the
        recording&apos;s number of exchanges in the list below.
      </p>
    </form>
  );
}
