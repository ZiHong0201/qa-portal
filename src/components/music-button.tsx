"use client";

import { MUSIC_BUTTON_ATTR, type MusicStatus } from "@/lib/use-quiz-music";

export type MusicButtonText = {
  musicOn: string;
  musicOff: string;
  musicTap: string;
  musicTurnOff: string;
  musicTurnOn: string;
};

/**
 * The live quiz's music switch: a speaker, struck through when off. Reads
 * "Music on" between questions too, since music is still switched on.
 */
export function MusicButton({
  status,
  onToggle,
  text,
  className = "",
}: {
  status: MusicStatus;
  onToggle: () => void;
  text: MusicButtonText;
  className?: string;
}) {
  const playing = status === "playing";
  const label = status === "off" ? text.musicOff : status === "waiting" ? text.musicTap : text.musicOn;
  return (
    <button
      type="button"
      {...{ [MUSIC_BUTTON_ATTR]: "" }}
      onClick={onToggle}
      aria-pressed={status !== "off"}
      aria-label={status === "off" ? text.musicTurnOn : status === "waiting" ? text.musicTap : text.musicTurnOff}
      title={status === "off" ? text.musicTurnOn : text.musicTurnOff}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors ${className} ${
        status === "waiting" ? "animate-pulse" : ""
      }`}
    >
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
        <path d="M11 5 6 9H3v6h3l5 4V5Z" fill="currentColor" stroke="none" />
        {status === "off" ? (
          <path d="m16 9 5 6m0-6-5 6" strokeLinecap="round" />
        ) : (
          <>
            <path d="M15.5 8.5a5 5 0 0 1 0 7" strokeLinecap="round" />
            <path d="M18.5 5.5a9 9 0 0 1 0 13" strokeLinecap="round" className={playing ? "" : "opacity-40"} />
          </>
        )}
      </svg>
      <span>{label}</span>
    </button>
  );
}
