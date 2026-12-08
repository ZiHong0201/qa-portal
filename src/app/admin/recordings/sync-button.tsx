"use client";

import { useActionState } from "react";
import { syncRecordingsNow } from "@/lib/actions/recordings";

export function SyncButton() {
  const [state, formAction, pending] = useActionState(async () => syncRecordingsNow(), {});
  return (
    <form action={formAction} className="flex flex-col items-end gap-1">
      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-sky-600 px-3 py-1.5 text-sm text-white hover:bg-sky-700 disabled:opacity-50"
      >
        {pending ? "Syncing…" : "Sync now"}
      </button>
      {state.error && <p className="max-w-xs text-right text-xs text-rose-700">{state.error}</p>}
      {state.success && <p className="max-w-xs text-right text-xs text-green-700">{state.success}</p>}
    </form>
  );
}
