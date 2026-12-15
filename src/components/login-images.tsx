"use client";

import { useEffect, useState } from "react";
import type { LivePopupAd } from "@/lib/announcements.server";

/** How long each image stays up when several are live, in milliseconds. */
const ROTATE_MS = 6000;

/**
 * The images an admin set to show beside the login form: a pop-up ad's
 * picture, caption and link, read before signing in. One at a time; when
 * several are live they take turns, and the dots underneath pick one.
 *
 * `imgClassName` sizes the picture, since each login page has its own room
 * for it (Mr Tan's cannot scroll, YH Ideal's panel can).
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
  /** "dark" on YH Ideal's navy panel, for the caption and dots. */
  tone?: "light" | "dark";
}) {
  const [index, setIndex] = useState(0);
  const count = images.length;

  useEffect(() => {
    if (count < 2) return;
    const timer = setInterval(() => setIndex((i) => (i + 1) % count), ROTATE_MS);
    return () => clearInterval(timer);
  }, [count]);

  if (count === 0) return null;
  const ad = images[index % count];

  // eslint-disable-next-line @next/next/no-img-element
  const picture = <img src={ad.imageUrl} alt={ad.title ?? ""} className={`w-full rounded-2xl object-contain ${imgClassName}`} />;

  return (
    <figure className={`flex flex-col items-center ${className}`}>
      <div key={ad.id} className="animate-fade-in w-full">
        {ad.linkUrl ? (
          <a href={ad.linkUrl} target="_blank" rel="noopener noreferrer" className="block">
            {picture}
          </a>
        ) : (
          picture
        )}
      </div>
      {ad.title && (
        <figcaption
          className={`mt-2 text-center text-sm ${tone === "dark" ? "text-[#DDE1E7]" : "text-slate-600"}`}
        >
          {ad.title}
        </figcaption>
      )}
      {count > 1 && (
        <div className="mt-2 flex gap-1.5">
          {images.map((img, i) => (
            <button
              key={img.id}
              type="button"
              aria-label={`Image ${i + 1} of ${count}`}
              aria-current={i === index % count}
              onClick={() => setIndex(i)}
              className={`h-2 w-2 rounded-full transition-colors ${
                i === index % count
                  ? tone === "dark" ? "bg-white" : "bg-slate-600"
                  : tone === "dark" ? "bg-white/30" : "bg-slate-300"
              }`}
            />
          ))}
        </div>
      )}
    </figure>
  );
}
