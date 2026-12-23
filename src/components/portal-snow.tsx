"use client";

import { usePathname } from "next/navigation";
import { Snowfall } from "@/components/snowfall";

// Pages where a student is answering or playing: no snow there, so nothing
// moves at the edge of their eye while they think.
const QUIET = [/\/dashboard\/sets\/[^/]+/, /\/dashboard\/game/, /\/dashboard\/bots\/[^/]+/, /\/dashboard\/simulations\/[^/]+/];

/**
 * Snow behind the pages inside the portal over Christmas. Sits under the
 * page's cards (the layout isolates its stacking, and this layer is at -z-10),
 * so it only shows in the gaps between them and never over text.
 */
export function PortalSnow() {
  const pathname = usePathname();
  if (QUIET.some((re) => re.test(pathname))) return null;
  return <Snowfall color="#8FA6C8" className="fixed inset-0 -z-10" />;
}
