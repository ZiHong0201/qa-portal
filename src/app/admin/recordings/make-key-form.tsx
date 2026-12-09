"use client";

import { useActionState, useState } from "react";
import { makeUploadKey } from "@/lib/actions/recordings";
import { teacherAiPrompt } from "@/lib/recording-prompt";

/**
 * Makes a teacher a new upload key and shows it once, to copy and pass on -
 * on its own, and inside a ready-made prompt for the teacher's own AI. Only
 * its hash is kept, so once this box is closed the key cannot be shown again;
 * making another replaces it.
 */
export function MakeKeyForm({
  centreId,
  teachers,
  apiUrl,
  subjects,
  own = false,
}: {
  centreId: string;
  teachers: { id: string; name: string }[];
  apiUrl: string;
  subjects: string[];
  /** A teacher making their own key: the box speaks to them, not about them. */
  own?: boolean;
}) {
  const [state, formAction, pending] = useActionState(makeUploadKey, {});
  const [copied, setCopied] = useState<"key" | "prompt" | null>(null);
  const prompt = state.key ? teacherAiPrompt({ key: state.key, apiUrl, subjects }) : "";
  const copy = (what: "key" | "prompt", text: string) => {
    void navigator.clipboard.writeText(text).then(() => setCopied(what));
  };

  return (
    <div className="flex flex-col gap-2">
      <form action={formAction} className="flex flex-wrap items-center gap-2">
        <input type="hidden" name="centreId" value={centreId} />
        {/* A teacher makes only their own key, so there is nothing to choose. */}
        {teachers.length === 1 ? (
          <input type="hidden" name="teacherId" value={teachers[0].id} />
        ) : (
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
        )}
        <button
          type="submit"
          disabled={pending}
          onClick={() => setCopied(null)}
          className="rounded-md bg-sky-600 px-3 py-1.5 text-sm text-white hover:bg-sky-700 disabled:opacity-50"
        >
          {pending ? "Making…" : teachers.length === 1 ? `Make a new key for ${teachers[0].name}` : "Make new key"}
        </button>
        {state.error && <span className="text-xs text-rose-700">{state.error}</span>}
      </form>

      {state.key && (
        <div className="rounded-md border border-amber-300 bg-amber-50 p-3">
          <p className="mb-1 text-xs font-medium text-amber-900">
            {own
              ? "Your new key - copy it now. It won't be shown again."
              : `${state.teacher}'s new key - copy it now and send it to them. It won't be shown again.`}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <code className="rounded bg-white px-2 py-1 text-xs break-all text-gray-900">{state.key}</code>
            <button
              type="button"
              onClick={() => copy("key", state.key!)}
              className="rounded-md border border-amber-400 px-2 py-1 text-xs text-amber-900 hover:bg-amber-100"
            >
              {copied === "key" ? "Copied" : "Copy key"}
            </button>
          </div>

          <p className="mt-3 mb-1 text-xs font-medium text-amber-900">
            {own
              ? "Easier: paste this prompt into your own AI (ChatGPT, Claude, Gemini…) - your key is already in it. Paste it in once, then paste each Zoom link: the AI asks for the form, subject and lesson, sends the recording here, and writes the WhatsApp notice."
              : `Or send ${state.teacher} this prompt for their own AI (ChatGPT, Claude, Gemini…), with the key already in it. They paste it in once, then paste each Zoom link: the AI asks for the form, subject and lesson, sends the recording here, and writes the WhatsApp notice.`}
          </p>
          <textarea
            readOnly
            value={prompt}
            rows={8}
            onFocus={(e) => e.currentTarget.select()}
            className="w-full rounded-md border border-amber-300 bg-white p-2 font-mono text-xs text-gray-800"
          />
          <button
            type="button"
            onClick={() => copy("prompt", prompt)}
            className="mt-1 rounded-md bg-amber-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-700"
          >
            {copied === "prompt" ? "Copied" : own ? "Copy prompt for your AI" : "Copy prompt for their AI"}
          </button>
        </div>
      )}
    </div>
  );
}
