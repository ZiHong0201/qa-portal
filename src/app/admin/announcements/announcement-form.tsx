"use client";

import { useActionState, useState } from "react";
import type { FormState } from "@/lib/actions/auth";
import {
  ANNOUNCEMENT_MAX_LENGTH,
  ANNOUNCEMENT_PLACEMENTS,
  type AnnouncementPlacement,
  showsInBar,
  showsOnLogin,
} from "@/lib/announcements";
import { LoginAnnouncements } from "@/components/login-announcements";
import { WindowFields } from "./window-fields";
import { Marquee, Megaphone } from "@/components/marquee";
import type { CentreOption } from "@/lib/centres";
import { CentreCheckboxes } from "../centre-checkboxes";

type Initial = {
  message: string;
  startsAt: string;
  endsAt: string;
  isActive: boolean;
  centreIds: string[];
  placement: AnnouncementPlacement;
};

export function AnnouncementForm({
  action,
  initial,
  centres,
  mustPick,
  submitLabel,
}: {
  action: (prevState: FormState, formData: FormData) => Promise<FormState>;
  initial?: Initial;
  centres: CentreOption[];
  /** A centre's admin: their own centres only, at least one ticked. */
  mustPick?: boolean;
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const [message, setMessage] = useState(initial?.message ?? "");
  const [placement, setPlacement] = useState<AnnouncementPlacement>(initial?.placement ?? "bar");

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {state.error && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>
      )}

      <div>
        <label className="mb-1 block text-sm font-medium" htmlFor="message">
          Message
        </label>
        <textarea
          id="message"
          name="message"
          rows={2}
          required
          maxLength={ANNOUNCEMENT_MAX_LENGTH}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="e.g. Trial SPM starts on 6 October - check your timetable."
          className="w-full rounded-md border border-gray-300 px-3 py-2"
        />
        <p className="mt-1 text-xs text-gray-500">
          {message.length}/{ANNOUNCEMENT_MAX_LENGTH} characters.
          {showsInBar(placement) && " In the top bar it scrolls right to left, so keep it to one sentence."}
        </p>
      </div>

      <fieldset className="rounded-md border border-gray-200 p-4">
        <legend className="px-1 text-sm font-medium">Show on</legend>
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          {(Object.keys(ANNOUNCEMENT_PLACEMENTS) as AnnouncementPlacement[]).map((p) => (
            <label key={p} className="flex items-center gap-2 text-sm">
              <input
                type="radio"
                name="placement"
                value={p}
                checked={placement === p}
                onChange={() => setPlacement(p)}
                className="h-4 w-4"
              />
              {ANNOUNCEMENT_PLACEMENTS[p]}
            </label>
          ))}
        </div>
        <p className="mt-2 text-xs text-gray-500">
          The login page is public: anyone who opens it can read the notice, signed in or not.
        </p>
      </fieldset>

      {/* Live previews of the real bar and login card, so the length and pace
          can be judged before it goes out to every student. */}
      {message.trim() && (
        <div className="flex flex-col gap-3">
          {showsInBar(placement) && (
            <div>
              <p className="mb-1 text-sm font-medium">Top bar preview</p>
              <div className="overflow-hidden rounded-md border border-gray-200">
                <TickerPreview text={message.trim()} />
              </div>
            </div>
          )}
          {showsOnLogin(placement) && (
            <div>
              <p className="mb-1 text-sm font-medium">Login page preview</p>
              <div className="max-w-sm">
                <LoginAnnouncements announcements={[{ id: "preview", message: message.trim() }]} title="Announcement" />
              </div>
            </div>
          )}
        </div>
      )}

      <WindowFields initial={initial} />

      <CentreCheckboxes centres={centres} selected={initial?.centreIds} what="notice" mustPick={mustPick} />

      <button
        type="submit"
        disabled={pending}
        className="self-start rounded-md bg-sky-600 px-4 py-2 text-white hover:bg-sky-700 disabled:opacity-50"
      >
        {pending ? "Saving..." : submitLabel}
      </button>
    </form>
  );
}

// The real bar's own components, so the preview cannot drift from what
// students actually see - only the source of the text differs.
function TickerPreview({ text }: { text: string }) {
  return (
    <div className="flex items-center gap-2 bg-sky-900 px-3 py-1.5 text-white">
      <Megaphone />
      <Marquee text={text} />
    </div>
  );
}
