"use client";

import { useEffect, useRef, useState } from "react";
import { useUiLang } from "@/components/ui-language";
import { setsText } from "@/lib/text/sets";
import { TickIcon } from "./send-check";

/** A made-up page, no student's: the same one beside every question. */
const RIGHT = "/examples/paper-answer.png";
const WRONG = "/examples/paper-answer-wrong.png";

/**
 * What a good photo of the paper looks like, beside the button that takes one:
 * one question to a photo, its parts labelled and apart, so the teacher can
 * find each answer. A tap opens it big, with a wrong one under it.
 */
export function PhotoExample({ alone }: { /** A question with no parts to label. */ alone: boolean }) {
  const t = setsText[useUiLang()];
  const [open, setOpen] = useState(false);
  const rules = alone ? [t.exampleRuleOne] : t.exampleRules;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className="mb-3 flex w-full items-start gap-3 rounded-lg border border-sky-200 bg-white p-2.5 text-left hover:border-sky-400"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={RIGHT}
          alt=""
          width={1000}
          height={1014}
          className="h-auto w-28 shrink-0 rounded border border-gray-300 bg-[#fff] sm:w-36"
        />
        <span className="min-w-0 text-sm text-gray-700">
          <span className="mb-1 flex items-center gap-1.5 font-semibold text-sky-950">
            <RoundTick /> {t.example}
          </span>
          {rules.map((rule) => (
            <span key={rule} className="block leading-snug not-first:mt-0.5">
              {rule}
            </span>
          ))}
          <span className="mt-1 block font-medium text-sky-700">{t.seeBigger}</span>
        </span>
      </button>
      {open && <ExampleDialog rules={rules} onClose={() => setOpen(false)} />}
    </>
  );
}

function ExampleDialog({ rules, onClose }: { rules: string[]; onClose: () => void }) {
  const t = setsText[useUiLang()];
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-label={t.exampleTitle}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-hidden rounded-t-2xl bg-white p-0 text-gray-900 backdrop:bg-slate-900/60 sm:m-auto sm:max-w-md sm:rounded-2xl"
    >
      <div className="flex max-h-[92dvh] flex-col" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
        <div className="flex items-center justify-between gap-3 border-b border-sky-100 px-4 py-2">
          <h2 className="text-lg font-bold text-sky-950">{t.exampleTitle}</h2>
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 rounded-lg px-3 font-medium text-sky-700 hover:bg-sky-50"
          >
            {t.closePicture}
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          <p className="mb-2 flex items-center gap-2 font-semibold text-emerald-800">
            <RoundTick /> {t.likeThis}
          </p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={RIGHT}
            alt={rules.join(". ")}
            width={1000}
            height={1014}
            className="h-auto w-full rounded-md border border-gray-300 bg-[#fff]"
          />
          <ul className="mt-2 mb-5 list-disc pl-5 text-sm text-gray-800">
            {rules.map((rule) => (
              <li key={rule} className="mt-1">
                {rule}
              </li>
            ))}
          </ul>
          <p className="mb-2 flex items-center gap-2 font-semibold text-rose-700">
            <span aria-hidden className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-rose-700 text-xs text-white">
              ✕
            </span>
            {t.notLikeThis}
          </p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={WRONG}
            alt=""
            width={1000}
            height={817}
            className="h-auto w-2/3 rounded-md border border-gray-300 bg-[#fff]"
          />
          <p className="mt-2 text-sm text-gray-700">{t.exampleWrong}</p>
        </div>
      </div>
    </dialog>
  );
}

function RoundTick() {
  return (
    <span aria-hidden className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-emerald-700 text-white">
      <TickIcon className="h-3.5 w-3.5" />
    </span>
  );
}
