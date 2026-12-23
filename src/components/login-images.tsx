"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { LivePopupAd } from "@/lib/announcements.server";
import { useUiLang } from "@/components/ui-language";
import { SWIPE_ROW, SwipeControls, useSwipe } from "@/components/swipe-cards";

/** How long each image stays up when several are live, in milliseconds. */
const ROTATE_MS = 6000;

const TEXT = {
  en: { enlarge: "Tap to enlarge", close: "Close", open: "Open link", zoomIn: "Tap the picture to zoom in", zoomOut: "Tap the picture to fit the screen" },
  zh: { enlarge: "点击放大", close: "关闭", open: "打开链接", zoomIn: "点击图片放大", zoomOut: "点击图片缩回" },
} as const;

/**
 * The images an admin set to show beside the login form: a pop-up ad's
 * picture, caption and link, read before signing in. When several are live
 * they are cards to swipe through, turning on their own until touched.
 *
 * `imgClassName` sizes the picture, since each login page has its own room
 * for it (Mr Tan's cannot scroll, YH Ideal's panel can). That room is small
 * on a phone, so a tap opens the picture full screen, where a second tap
 * shows it at full size to pan around; the link, if any, is a button there.
 */
export function LoginImages({
  images,
  className = "",
  imgClassName = "max-h-[60dvh]",
  tone = "light",
}: {
  images: LivePopupAd[];
  className?: string;
  imgClassName?: string;
  /** "dark" on the centres' coloured panels, for the caption and dots. */
  tone?: "light" | "dark";
}) {
  const t = TEXT[useUiLang()] ?? TEXT.en;
  const count = images.length;
  const { index, go, track } = useSwipe(count);
  const [open, setOpen] = useState(false);
  // Once someone turns the cards themselves, they stop turning on their own.
  const [touched, setTouched] = useState(false);

  // Nor while the picture is open: it would swap under the reader.
  useEffect(() => {
    if (count < 2 || open || touched) return;
    const timer = setTimeout(() => go((index + 1) % count), ROTATE_MS);
    return () => clearTimeout(timer);
  }, [count, index, open, touched, go]);

  if (count === 0) return null;
  const ad = images[index];

  return (
    <figure className={`flex flex-col items-center ${className}`}>
      <div
        {...track}
        onPointerDown={() => setTouched(true)}
        onWheel={() => setTouched(true)}
        className={`w-full gap-4 ${SWIPE_ROW}`}
      >
        {images.map((img) => (
          <div key={img.id} className="w-full shrink-0 snap-center">
            <button
              type="button"
              onClick={() => setOpen(true)}
              aria-label={`${t.enlarge}${img.title ? `: ${img.title}` : ""}`}
              // As wide as the picture, so the badge sits on its corner.
              className="group relative mx-auto block w-fit max-w-full cursor-zoom-in"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={img.imageUrl}
                alt={img.title ?? ""}
                draggable={false}
                className={`block max-w-full rounded-2xl object-contain ${imgClassName}`}
              />
              <span className="pointer-events-none absolute right-2 bottom-2 flex items-center gap-1 rounded-full bg-black/60 px-2.5 py-1 text-xs font-medium text-white shadow transition-colors group-hover:bg-black/75">
                <ZoomIcon />
                {t.enlarge}
              </span>
            </button>
          </div>
        ))}
      </div>
      {ad.title && (
        <figcaption
          className={`mt-2 text-center text-sm ${tone === "dark" ? "text-[#DDE1E7]" : "text-slate-600"}`}
        >
          {ad.title}
        </figcaption>
      )}
      <SwipeControls
        count={count}
        index={index}
        tone={tone}
        go={(i) => {
          setTouched(true);
          go(i);
        }}
      />
      {/* On <body>, so no blurred or animated panel above can clip the overlay. */}
      {open && createPortal(<ImageViewer ad={ad} text={t} onClose={() => setOpen(false)} />, document.body)}
    </figure>
  );
}

function ImageViewer({
  ad,
  text: t,
  onClose,
}: {
  ad: LivePopupAd;
  text: (typeof TEXT)[keyof typeof TEXT];
  onClose: () => void;
}) {
  const [zoomed, setZoomed] = useState(false);

  // Escape closes, and the page behind stays still, as with the pop-up ads.
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKeyDown);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previous;
    };
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={ad.title ?? t.enlarge}
      className="animate-fade-in fixed inset-0 z-50 flex flex-col bg-black/95 backdrop-blur-sm"
      onClick={onClose}
    >
      <div className="flex shrink-0 items-center justify-end gap-2 p-3" onClick={(e) => e.stopPropagation()}>
        {ad.linkUrl && (
          <a
            href={ad.linkUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-slate-900 shadow hover:bg-slate-100"
          >
            {t.open}
          </a>
        )}
        <button
          type="button"
          onClick={onClose}
          aria-label={t.close}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-2xl leading-none text-white hover:bg-white/25"
        >
          &times;
        </button>
      </div>

      {/* Fitted to the screen first; tapped, at its own size, to scroll round. */}
      <div
        className={`min-h-0 flex-1 overflow-auto px-3 ${zoomed ? "" : "flex items-center justify-center"}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={ad.imageUrl}
          alt={ad.title ?? ""}
          onClick={(e) => {
            e.stopPropagation();
            setZoomed((z) => !z);
          }}
          className={
            zoomed
              ? "mx-auto block max-w-none cursor-zoom-out"
              : "block max-h-full max-w-full cursor-zoom-in object-contain"
          }
        />
      </div>

      <p className="shrink-0 px-4 py-3 text-center text-sm text-white/80" onClick={(e) => e.stopPropagation()}>
        {ad.title && <span className="block font-medium text-white">{ad.title}</span>}
        {zoomed ? t.zoomOut : t.zoomIn}
      </p>
    </div>
  );
}

function ZoomIcon() {
  return (
    <svg aria-hidden viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" className="h-3.5 w-3.5">
      <circle cx="8.5" cy="8.5" r="5.5" />
      <path d="M12.5 12.5 17 17M8.5 6v5M6 8.5h5" strokeLinecap="round" />
    </svg>
  );
}
