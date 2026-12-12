// Maintenance mode: while it is on, students, parents and anyone signed out
// see the maintenance page instead of the portal; staff still reach /admin
// through their own login (/mrtan/admin, /yhidealacademy/admin).
//
// Switched with environment variables in Vercel, then a redeploy (Vercel
// gives a deployment the variables it had when it was built):
//   MAINTENANCE_MODE=on              turns it on; remove it, or set "off", to end it
//   MAINTENANCE_UNTIL=12 Dec, 11pm   optional: when the portal is expected back,
//                                    shown on the page exactly as written
//
// Decided in the proxy before anything signs the visitor in, and the page
// itself reads nothing from the database, so the notice still shows when the
// database is the thing being worked on.

import { FRONT_DOORS, type FrontDoorSlug, isFrontDoorSlug } from "@/lib/front-door";

export const MAINTENANCE_PATH = "/maintenance";

export function maintenanceOn(): boolean {
  return ["on", "1", "true", "yes"].includes((process.env.MAINTENANCE_MODE ?? "").trim().toLowerCase());
}

/** When the portal is expected back, as the admin wrote it; null if not given. */
export function maintenanceUntil(): string | null {
  const until = process.env.MAINTENANCE_UNTIL?.trim();
  return until ? until : null;
}

/**
 * Whether a path stays open during maintenance: the staff side only. Payment
 * pages are the admin's alone, so they stay open too.
 */
export function openDuringMaintenance(pathname: string): boolean {
  const under = (p: string) => pathname === p || pathname.startsWith(`${p}/`);
  if (under("/admin") || under("/payment")) return true;
  return Object.values(FRONT_DOORS).some((door) => under(`${door.path}/admin`));
}

/** The centre door a path is under, else the one this browser came through. */
export function maintenanceDoor(pathname: string, cookieDoor: string | undefined): FrontDoorSlug {
  const first = pathname.split("/")[1];
  if (isFrontDoorSlug(first)) return first;
  return isFrontDoorSlug(cookieDoor) ? cookieDoor : "mrtan";
}
