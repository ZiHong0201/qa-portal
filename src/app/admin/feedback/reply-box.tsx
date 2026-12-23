"use client";

import { useActionState, useState } from "react";
import { replyToFeedback } from "@/lib/actions/feedback";
import { MAX_REPLY, type FeedbackStatus } from "@/lib/feedback";
import type { Result } from "@/lib/password.server";

const STATUSES: { value: FeedbackStatus; label: string }[] = [
  { value: "SEEN", label: "👀 Seen" },
  { value: "TRYING", label: "🛠 Will try" },
  { value: "DONE", label: "✓ Done" },
];

/**
 * The teacher's answer under a message: a status the student sees as a tag,
 * and a few words they read under their message. Either may be left empty.
 * Tapping the chosen status again clears it.
 */
export function ReplyBox({
  feedbackId,
  status: savedStatus,
  reply: savedReply,
}: {
  feedbackId: string;
  status: FeedbackStatus | null;
  reply: string | null;
}) {
  const [status, setStatus] = useState<FeedbackStatus | null>(savedStatus);
  const [reply, setReply] = useState(savedReply ?? "");
  const [state, action, pending] = useActionState(
    (prev: Result, f: FormData) => replyToFeedback(feedbackId, prev, f),
    {}
  );
  const unchanged = status === savedStatus && reply.trim() === (savedReply ?? "");

  return (
    <form action={action} className="mt-3 rounded-lg bg-gray-50 p-3">
      <input type="hidden" name="status" value={status ?? ""} />
      <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
        <span className="text-gray-500">Status:</span>
        {STATUSES.map((s) => (
          <button
            key={s.value}
            type="button"
            onClick={() => setStatus(status === s.value ? null : s.value)}
            aria-pressed={status === s.value}
            className={`rounded-full border px-2.5 py-1 ${
              status === s.value
                ? "border-sky-500 bg-sky-50 font-medium text-sky-800"
                : "border-gray-300 bg-white text-gray-700 hover:bg-gray-100"
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>
      <textarea
        name="reply"
        rows={2}
        maxLength={MAX_REPLY}
        value={reply}
        onChange={(e) => setReply(e.target.value)}
        placeholder="Write a reply the student will see (optional)"
        className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm"
      />
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <span className={`text-xs ${state.error ? "text-red-700" : state.success && unchanged ? "text-green-700" : "text-gray-500"}`}>
          {state.error ?? (state.success && unchanged ? state.success : "The student sees this under their message.")}
        </span>
        <button
          type="submit"
          disabled={pending || unchanged}
          className="rounded-md bg-sky-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-sky-700 disabled:opacity-50"
        >
          {pending ? "Saving…" : savedReply || savedStatus ? "Save reply" : "Send reply"}
        </button>
      </div>
    </form>
  );
}
