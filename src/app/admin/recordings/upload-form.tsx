"use client";

import { useActionState } from "react";
import { uploadRecordingsCsv } from "@/lib/actions/recordings";

export function UploadForm({ centreId }: { centreId: string }) {
  const [state, formAction, pending] = useActionState(uploadRecordingsCsv, {});
  return (
    <form action={formAction} className="flex flex-col gap-2">
      <input type="hidden" name="centreId" value={centreId} />
      <input
        type="file"
        name="file"
        accept=".csv,text/csv"
        className="text-sm file:mr-3 file:rounded-md file:border-0 file:bg-sky-50 file:px-3 file:py-1.5 file:text-sky-700"
      />
      <textarea
        name="csv"
        rows={4}
        placeholder={"…or paste rows here, header line first:\ndate,start,class,form,subject,lesson,minutes,zoom_share_link,zoom_deletes_on"}
        className="w-full rounded-md border border-gray-300 px-3 py-2 font-mono text-xs"
      />
      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-sky-600 px-3 py-1.5 text-sm text-white hover:bg-sky-700 disabled:opacity-50"
        >
          {pending ? "Importing…" : "Import"}
        </button>
        {state.error && <p className="text-xs text-rose-700">{state.error}</p>}
        {state.success && <p className="text-xs text-green-700">{state.success}</p>}
      </div>
    </form>
  );
}
