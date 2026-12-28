"use client";

import { usePathname } from "next/navigation";

// Pages where a student is answering, playing or watching a lesson.
const QUIET = [
  /\/dashboard\/sets\/[^/]+/,
  /\/dashboard\/game/,
  /\/dashboard\/bots\/[^/]+/,
  /\/dashboard\/simulations\/[^/]+/,
  /\/dashboard\/recordings\/[^/]+/,
];

/** Its children, except on the quiet pages. A wrapper, so the drawings themselves stay out of the browser's script. */
export function NotWhileAnswering({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return QUIET.some((re) => re.test(pathname)) ? null : children;
}
