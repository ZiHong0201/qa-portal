"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ChoiceText } from "@/components/question-text";
import { useUiLang } from "@/components/ui-language";
import { blockingHandlers } from "@/lib/integrity";
import { setsText } from "@/lib/text/sets";

/** The question's options, so a student can answer from the enlarged picture. */
export type PictureAnswer = {
  choices: { id: string; text: string }[];
  picked: string | null;
  onPick: (choiceId: string) => void;
};

/**
 * A question's picture, never taller than about half the screen, so the
 * options sit under it instead of a scroll away. Fitting a tall one makes its
 * labels small, so a tap opens it full width, with the options along the
 * bottom of the screen: some papers print the four options inside the picture,
 * one under another, and those can only be compared at full size.
 */
export function QuestionPicture({
  src,
  alt,
  className = "",
  compact = false,
  answer,
  aside,
}: {
  src: string;
  alt: string;
  className?: string;
  /** Smaller, where long options have to fit under it too (the live quiz). */
  compact?: boolean;
  /** Left out once answered, and for a written question. */
  answer?: PictureAnswer;
  /** Shown at the top of the enlarged picture: the live quiz's clock. */
  aside?: ReactNode;
}) {
  const t = setsText[useUiLang()];
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const close = () => {
    setOpen(false);
    opener.current?.focus();
  };
  return (
    <div className={className} {...blockingHandlers()}>
      <button
        ref={opener}
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`${alt}. ${t.enlarge}`}
        className="relative block w-fit max-w-full cursor-zoom-in"
      >
        {/* The least height keeps it readable on a phone held sideways. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt=""
          className={`block h-auto w-auto max-w-full rounded-md border border-sky-200 object-contain ${
            compact ? "max-h-[max(9rem,22svh)]" : "max-h-[max(15rem,42svh)] sm:max-h-[max(15rem,50svh)]"
          }`}
        />
      </button>
      <button
        type="button"
        tabIndex={-1}
        aria-hidden
        onClick={() => setOpen(true)}
        className="mt-1 inline-flex items-center gap-1 py-1 text-xs font-medium text-sky-700"
      >
        <ZoomIcon />
        {t.enlarge}
      </button>
      {/* On <body>, so the card's own animation can't clip or shift it. */}
      {open &&
        createPortal(<PictureViewer src={src} alt={alt} answer={answer} aside={aside} onClose={close} />, document.body)}
    </div>
  );
}

/** The picture filling the screen, with the options along the bottom when it has any. */
export function PictureViewer({
  src,
  alt,
  answer,
  aside,
  onClose,
}: {
  src: string;
  alt: string;
  answer?: PictureAnswer;
  aside?: ReactNode;
  onClose: () => void;
}) {
  const t = setsText[useUiLang()];
  const [bigger, setBigger] = useState(false);
  const closeButton = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  // Escape closes, and the page behind stays still.
  useEffect(() => {
    closeButton.current?.focus();
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onCloseRef.current();
    }
    document.addEventListener("keydown", onKeyDown);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previous;
    };
  }, []);

  // Options that are only a letter fit in one row; longer ones are a list.
  const short = !!answer && answer.choices.length <= 5 && answer.choices.every((c) => c.text.trim().length <= 4);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={alt}
      className="fixed inset-0 z-50 flex flex-col bg-white select-none"
      // Clear of a phone's notch and home bar.
      style={{ paddingTop: "env(safe-area-inset-top)", paddingBottom: "env(safe-area-inset-bottom)" }}
      {...blockingHandlers()}
    >
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-sky-100 px-3 py-2">
        <button
          type="button"
          onClick={() => setBigger((b) => !b)}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-sky-200 px-3 text-sm font-medium text-sky-700 hover:bg-sky-50"
        >
          <ZoomIcon />
          {bigger ? t.zoomOut : t.zoomIn}
        </button>
        {aside}
        <button
          ref={closeButton}
          type="button"
          onClick={onClose}
          className="min-h-11 rounded-lg bg-sky-600 px-4 text-sm font-medium text-white hover:bg-sky-700"
        >
          {t.closePicture}
        </button>
      </div>

      {/* Full width, and scrolled if it is taller than the screen. */}
      <div className="min-h-0 flex-1 overflow-auto overscroll-contain p-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={alt}
          className={`mx-auto block h-auto rounded-md bg-[#fff] ${bigger ? "w-[200%] max-w-none sm:w-[130%]" : "w-full max-w-2xl"}`}
        />
      </div>

      {answer && (
        <div className="shrink-0 border-t border-sky-200 bg-white px-3 py-2">
          <p id="picture-answer" className="mb-1.5 text-xs font-semibold text-sky-800">
            {t.pickHere}
          </p>
          <div
            role="radiogroup"
            aria-labelledby="picture-answer"
            className={short ? "mx-auto flex max-w-2xl gap-2" : "mx-auto flex max-h-[32svh] max-w-2xl flex-col gap-1.5 overflow-y-auto"}
          >
            {answer.choices.map((c) => {
              const on = answer.picked === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => answer.onPick(c.id)}
                  className={`min-h-11 rounded-lg border px-3 py-2 ${short ? "flex-1 text-center font-semibold" : "shrink-0 text-left"} ${
                    on ? "border-sky-600 bg-sky-600 text-white" : "border-sky-200 text-gray-900 hover:bg-sky-50"
                  }`}
                >
                  <ChoiceText text={c.text} />
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function ZoomIcon() {
  return (
    <svg aria-hidden viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" className="h-3.5 w-3.5 shrink-0">
      <circle cx="8.5" cy="8.5" r="5.5" />
      <path d="M12.5 12.5 17 17M8.5 6v5M6 8.5h5" strokeLinecap="round" />
    </svg>
  );
}
