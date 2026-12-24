"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { petText } from "@/lib/text/pet";

const t = petText.rules;

/**
 * The "?" on the pet page, and the scroll it opens: how a pet hatches, evolves
 * and is joined by others. The pictures are drawn by design/scroll.mjs.
 */
export function RulesScroll({ evolveAt, progress, className = "" }: { evolveAt: number; progress?: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button
        ref={button}
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t.open}
        aria-haspopup="dialog"
        className={`h-11 w-11 p-1 transition-transform hover:scale-110 active:scale-95 ${className}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/pet/scroll/question.png" alt="" className="h-full w-full [image-rendering:pixelated]" />
      </button>
      {/* On <body>, so the rounded card it sits in cannot clip it. */}
      {open &&
        createPortal(
          <Scroll
            evolveAt={evolveAt}
            progress={progress}
            onClose={() => {
              setOpen(false);
              button.current?.focus();
            }}
          />,
          document.body
        )}
    </>
  );
}

function Scroll({ evolveAt, progress, onClose }: { evolveAt: number; progress?: string; onClose: () => void }) {
  const close = useRef<HTMLButtonElement>(null);

  // Escape closes, and the page behind stays still, as with the pop-up ads.
  useEffect(() => {
    close.current?.focus({ preventScroll: true });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      // Nothing else in here takes the focus.
      if (e.key === "Tab") e.preventDefault();
    };
    document.addEventListener("keydown", onKeyDown);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previous;
    };
  }, [onClose]);

  const roll = "relative z-10 block w-full [image-rendering:pixelated]";
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pet-rules-title"
      className="animate-fade-in fixed inset-0 z-50 overflow-y-auto bg-black/60"
      onClick={onClose}
    >
      <div className="flex min-h-full items-center justify-center p-3">
        <div className="w-full max-w-md" onClick={(e) => e.stopPropagation()}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/pet/scroll/roll.png" alt="" className={roll} />
          {/* The paper unrolls by growing from no height, pushing the lower roll down. */}
          <div className="scroll-open -my-1 grid">
            <div
              className="overflow-hidden bg-[length:100%_auto] bg-repeat-y [image-rendering:pixelated]"
              style={{ backgroundImage: "url(/pet/scroll/paper.png)" }}
            >
              {/* Paper is paper in dark mode too, so its colours are fixed. */}
              <div className="px-[17%] pt-5 pb-6 text-[#3b2412]">
                <h2 id="pet-rules-title" className="text-center text-xl font-bold">
                  {t.title}
                </h2>
                <ol className="mt-4 flex flex-col gap-3">
                  {t.steps(evolveAt).map(({ title, body, picture }) => (
                    <li key={title} className="flex items-center gap-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={picture} alt="" className="h-12 w-12 shrink-0 object-contain" />
                      <p className="text-sm leading-snug">
                        <strong className="block text-base">{title}</strong>
                        {body}
                      </p>
                    </li>
                  ))}
                </ol>
                <p className="mt-4 border-t-2 border-dashed border-[#c9a86a] pt-3 text-center text-sm">{t.note}</p>
                {progress && <p className="mt-2 text-center text-sm font-bold">{progress}</p>}
                <div className="mt-4 text-center">
                  <button
                    ref={close}
                    type="button"
                    onClick={onClose}
                    className="rounded-md border-2 border-[#3b2412] bg-[#f2b63c] px-6 py-2 font-bold text-[#3b2412] hover:bg-[#ffd06a]"
                  >
                    {t.close}
                  </button>
                </div>
              </div>
            </div>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/pet/scroll/roll.png" alt="" className={roll} />
        </div>
      </div>
    </div>
  );
}
