"use client";

import { useActionState } from "react";
import { scheduleMaintenance } from "@/lib/actions/maintenance";

/** Start and end of a one-off maintenance window, in Malaysian time. */
export function MaintenanceScheduleForm({ start, end }: { start?: string; end?: string }) {
  const [state, formAction, pending] = useActionState(scheduleMaintenance, {});
  return (
    <form action={formAction} className="flex flex-col gap-2">
      <div className="flex flex-wrap items-end gap-2 text-xs">
        <label className="flex flex-col gap-1 text-gray-600">
          From
          <input
            type="datetime-local"
            name="start"
            required
            defaultValue={start}
            className="rounded-md border border-gray-300 px-2 py-1.5"
          />
        </label>
        <label className="flex flex-col gap-1 text-gray-600">
          Until
          <input
            type="datetime-local"
            name="end"
            required
            defaultValue={end}
            className="rounded-md border border-gray-300 px-2 py-1.5"
          />
        </label>
        <button
          type="submit"
          disabled={pending}
          className="rounded-md border border-gray-300 px-3 py-1.5 font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
        >
          {pending ? "Saving…" : start ? "Change schedule" : "Schedule"}
        </button>
      </div>
      {state.error && <p className="text-xs text-red-700">{state.error}</p>}
    </form>
  );
}
