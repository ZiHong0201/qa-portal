"use client";

import { useActionState } from "react";
import { setAutoApprove } from "@/lib/actions/account-requests";
import { AUTO_APPROVE_SUBJECTS, MAX_PER_DAY, type AutoApproveSettings } from "@/lib/auto-approve";

/** Automatic approval of account requests: the switch, and how many a day. */
export function AutoApproveForm({
  settings,
  approvedToday,
  paused,
  missing,
}: {
  settings: AutoApproveSettings;
  approvedToday: number;
  paused: boolean;
  missing: string[];
}) {
  const [state, save, pending] = useActionState(setAutoApprove, {});
  return (
    <details className="mb-6 rounded-lg border border-gray-200 bg-white p-4">
      <summary className="cursor-pointer text-sm font-medium text-gray-800">
        Automatic approval of new students: {settings.on ? "on" : "off"}
        <span className="mt-1 block text-xs font-normal text-gray-500">
          {settings.on
            ? `Up to ${settings.perDay} students a day. ${approvedToday} approved since 8 AM, yours included.`
            : "Every new request waits for a teacher."}
          {settings.on && paused && " Paused until 8 AM tomorrow, because an email could not be sent."}
          {settings.on && missing.length > 0 && ` Not in your subjects list, so left out: ${missing.join(", ")}.`}
        </span>
      </summary>
      <form action={save} className="mt-4 flex flex-col gap-3 text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" name="on" defaultChecked={settings.on} />
          Approve new requests automatically, at every centre
        </label>
        <label className="flex flex-wrap items-center gap-2">
          Students a day, at most
          <input
            type="number"
            name="perDay"
            min={1}
            max={MAX_PER_DAY}
            required
            defaultValue={settings.perDay}
            className="w-24 rounded-md border border-gray-300 px-2 py-1"
          />
        </label>
        <p className="text-xs text-gray-500">
          Each approval sends two emails, and the free mail plan stops at 100 emails a day, so keep this at 40 unless you
          move to a paid mail plan. The rest are approved from 8 AM the next day.
        </p>
        <p className="text-xs text-gray-500">
          Form 1 to 3 get {AUTO_APPROVE_SUBJECTS["Form 1"].join(", ")}. Form 4 and 5 get{" "}
          {AUTO_APPROVE_SUBJECTS["Form 4"].join(", ")}. Other grades wait for you.
        </p>
        <div className="flex flex-wrap items-center gap-3">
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
      </form>
    </details>
  );
}
