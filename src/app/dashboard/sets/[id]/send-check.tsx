"use client";

import { useEffect, useRef, useState } from "react";
import { useUiLang } from "@/components/ui-language";
import { setsText } from "@/lib/text/sets";

/** One open part, and how it will be answered. */
export type CheckedPart = {
  id: string;
  label: string;
  /**
   * typed: its text goes. paper: it is on the photos, unless the student says
   * otherwise. The rest can't go yet: nothing at all, no photo, or no typed
   * final answer.
   */
  state: "typed" | "paper" | "empty" | "needsPhoto" | "needsText";
};

/**
 * The last look before a question is sent, since a sent answer can't be
 * changed: every part, how it is answered, and what is still empty. Nothing
 * reads the photos, so the student says which parts are on them.
 */
export function SendCheck({
  title,
  parts,
  pages,
  sending,
  error,
  onGoTo,
  onSend,
  onClose,
}: {
  title: string;
  parts: CheckedPart[];
  /** Photos taken. */
  pages: number;
  sending: boolean;
  error: string | null;
  onGoTo: (id: string) => void;
  /** With the ids of the parts to send. */
  onSend: (ids: string[]) => void;
  onClose: () => void;
}) {
  const t = setsText[useUiLang()];
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [left, setLeft] = useState<string[]>([]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const going = parts.filter((p) => p.state === "typed" || (p.state === "paper" && !left.includes(p.id)));
  const staying = parts.length - going.length;
  const anyPaper = parts.some((p) => p.state === "paper");
  const missing = { empty: t.partEmpty, needsPhoto: t.partNeedsPhoto, needsText: t.partNeedsText };

  return (
    <dialog
      ref={dialogRef}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        if (!sending) onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !sending) onClose();
      }}
      className="m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-hidden rounded-t-2xl bg-white p-0 text-gray-900 backdrop:bg-slate-900/60 sm:m-auto sm:max-w-md sm:rounded-2xl"
    >
      <div className="flex max-h-[92dvh] flex-col" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
        <div className="px-4 pt-4 pb-2">
          <h2 className="text-lg font-bold text-sky-950">{title}</h2>
          <p className="text-sm text-gray-700">
            {anyPaper && <>{t.tickOnPaper(pages)} </>}
            {t.cantChange}
          </p>
        </div>

        <ul className="min-h-0 flex-1 divide-y divide-sky-100 overflow-y-auto border-y border-sky-100 px-4">
          {parts.map((p) => {
            const row = "flex min-h-11 items-center gap-3 py-1.5";
            const name = <span className="w-16 shrink-0 font-semibold text-gray-900">{p.label}</span>;
            if (p.state === "paper") {
              const on = !left.includes(p.id);
              return (
                <li key={p.id}>
                  <label className={`${row} cursor-pointer`}>
                    {name}
                    <span className={`flex-1 text-sm ${on ? "text-gray-700" : "font-medium text-amber-800"}`}>
                      {on ? t.partOnPaper : t.partNotOnPaper}
                    </span>
                    <input
                      type="checkbox"
                      checked={on}
                      disabled={sending}
                      onChange={() => setLeft((l) => (on ? [...l, p.id] : l.filter((id) => id !== p.id)))}
                      className="h-5 w-5 shrink-0 accent-sky-600"
                    />
                  </label>
                </li>
              );
            }
            return (
              <li key={p.id} className={row}>
                {name}
                {p.state === "typed" ? (
                  <>
                    <span className="flex-1 text-sm text-gray-700">{t.partTyped}</span>
                    <TickIcon className="h-5 w-5 text-emerald-700" />
                  </>
                ) : (
                  <>
                    <span className="flex-1 text-sm font-medium text-amber-800">{missing[p.state]}</span>
                    <button
                      type="button"
                      disabled={sending}
                      onClick={() => onGoTo(p.id)}
                      className="min-h-10 shrink-0 text-sm font-semibold text-sky-700 hover:underline"
                    >
                      {t.goToPart}
                    </button>
                  </>
                )}
              </li>
            );
          })}
        </ul>

        <div className="px-4 py-3">
          {error && (
            <p role="alert" className="mb-2 rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {error}
            </p>
          )}
          <div className="flex gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={sending}
              className="min-h-12 rounded-lg border border-sky-200 px-4 font-medium text-sky-700 hover:bg-sky-50 disabled:opacity-50"
            >
              {t.goBack}
            </button>
            <button
              type="button"
              onClick={() => onSend(going.map((p) => p.id))}
              disabled={sending || going.length === 0}
              className="min-h-12 flex-1 rounded-lg bg-sky-600 px-4 font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
            >
              {sending ? t.sending : t.sendAnswers(going.length)}
            </button>
          </div>
          {staying > 0 && <p className="mt-2 text-sm text-gray-600">{t.restStaysOpen(staying)}</p>}
        </div>
      </div>
    </dialog>
  );
}

export function TickIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
    >
      <path d="M5 12.5 10 17.5 19 7" />
    </svg>
  );
}
