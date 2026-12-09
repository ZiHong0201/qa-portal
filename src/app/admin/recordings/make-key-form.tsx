"use client";

import { useActionState, useState } from "react";
import { makeUploadKey } from "@/lib/actions/recordings";

/**
 * Makes a teacher a new upload key and shows it once, to copy and pass on.
 * Only its hash is kept, so once this box is closed the key cannot be shown
 * again - making another replaces it.
 */
export function MakeKeyForm({ centreId, teachers }: { centreId: string; teachers: { id: string; name: string }[] }) {
  const [state, formAction, pending] = useActionState(makeUploadKey, {});
  const [copied, setCopied] = useState(false);

  return (
    <div className="flex flex-col gap-2">
      <form action={formAction} className="flex flex-wrap items-center gap-2">
        <input type="hidden" name="centreId" value={centreId} />
        <select name="teacherId" required className="rounded-md border border-gray-300 px-2 py-1.5 text-sm" defaultValue="">
          <option value="" disabled>
            Choose a teacher…
          </option>
          {teachers.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
        <button
          type="submit"
          disabled={pending}
          onClick={() => setCopied(false)}
          className="rounded-md bg-sky-600 px-3 py-1.5 text-sm text-white hover:bg-sky-700 disabled:opacity-50"
        >
          {pending ? "Making…" : "Make new key"}
        </button>
        {state.error && <span className="text-xs text-rose-700">{state.error}</span>}
      </form>

      {state.key && (
        <div className="rounded-md border border-amber-300 bg-amber-50 p-3">
          <p className="mb-1 text-xs font-medium text-amber-900">
            {state.teacher}&apos;s new key - copy it now and send it to them. It won&apos;t be shown again.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <code className="rounded bg-white px-2 py-1 text-xs break-all text-gray-900">{state.key}</code>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard.writeText(state.key!).then(() => setCopied(true));
              }}
              className="rounded-md border border-amber-400 px-2 py-1 text-xs text-amber-900 hover:bg-amber-100"
            >
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
