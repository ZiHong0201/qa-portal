"use client";

import { useActionState } from "react";
import { changeDueDate } from "@/lib/actions/recordings";

/** The last day one student can watch this recording. */
export function DueDateForm({ purchaseId, student, watchUntil }: { purchaseId: string; student: string; watchUntil: string }) {
  const [state, formAction, pending] = useActionState(changeDueDate, {});
  return (
    <form action={formAction} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="purchaseId" value={purchaseId} />
      <input
        // A new key once saved, so the box shows the saved date.
        key={watchUntil}
        name="watchUntil"
        type="date"
        required
        defaultValue={watchUntil}
        aria-label={`Due date for ${student}`}
        className="rounded-md border border-gray-300 px-2 py-1 text-sm"
      />
      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-sky-600 px-2.5 py-1 text-sm text-white hover:bg-sky-700 disabled:opacity-50"
      >
        {pending ? "Saving…" : "Save"}
      </button>
      {state.error && <span className="text-xs text-rose-700">{state.error}</span>}
      {state.success && <span className="text-xs text-green-700">{state.success}</span>}
    </form>
  );
}
