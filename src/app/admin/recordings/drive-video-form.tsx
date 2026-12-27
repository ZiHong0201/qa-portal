"use client";

import Link from "next/link";
import { useActionState } from "react";
import { removeDriveVideo, saveDriveVideo } from "@/lib/actions/recordings";
import { SubmitButton } from "@/components/submit-button";

/** One recording's Google Drive video: paste its link, or preview and remove it. */
export function DriveVideoForm({ recordingId, lesson, hasVideo }: { recordingId: string; lesson: string; hasVideo: boolean }) {
  const [state, formAction, pending] = useActionState(saveDriveVideo.bind(null, recordingId), {});

  if (hasVideo) {
    return (
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-3 text-xs">
          <Link href={`/admin/recordings/${recordingId}`} className="font-medium text-sky-700 hover:underline">
            Preview
          </Link>
          <form action={removeDriveVideo.bind(null, recordingId)}>
            <SubmitButton pendingText="Removing…" className="text-rose-700 hover:underline">
              Remove
            </SubmitButton>
          </form>
        </div>
        {state.success && <p className="max-w-52 text-xs text-green-700">{state.success}</p>}
      </div>
    );
  }
  return (
    <form action={formAction} className="flex flex-col gap-1">
      <div className="flex items-center gap-1">
        <input
          name="driveLink"
          type="url"
          required
          aria-label={`Drive link for ${lesson}`}
          placeholder="Drive link"
          className="w-36 rounded-md border border-gray-300 px-2 py-1 text-xs"
        />
        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-sky-600 px-2 py-1 text-xs text-white hover:bg-sky-700 disabled:opacity-50"
        >
          {pending ? "Checking…" : "Save"}
        </button>
      </div>
      {state.error && <p className="max-w-52 text-xs text-rose-700">{state.error}</p>}
    </form>
  );
}
