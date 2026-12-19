"use client";

import { useLinkStatus } from "next/link";

/**
 * Lets a tap on a card "feel" pressed on a phone. Put it inside a <Link>
 * that has PRESSABLE (lib/pressable) in its className: the card tints while the finger is
 * down, then pulses until the next page shows (a subject, paper or Bahagian
 * step stays on the same route, so no loading screen covers the wait).
 * Always rendered and only faded in, so it never shifts the layout.
 */
export function PressFeedback() {
  const { pending } = useLinkStatus();
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 rounded-[inherit] bg-sky-400/20 transition-opacity duration-150 ${
        pending ? "animate-pulse opacity-100" : "opacity-0 group-active:opacity-100"
      }`}
    />
  );
}

