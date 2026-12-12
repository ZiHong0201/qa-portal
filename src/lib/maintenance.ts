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

/** The session cookies (and their .0, .1... chunks), as Auth.js names them. */
export const SESSION_COOKIES = ["authjs.session-token", "__Secure-authjs.session-token"];

export function maintenanceOn(): boolean {
  return ["on", "1", "true", "yes"].includes((process.env.MAINTENANCE_MODE ?? "").trim().toLowerCase());
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * When the portal is expected back, in English and Chinese; null if not given.
 *
 * MAINTENANCE_UNTIL may be a Malaysian time written YYYYMMDDHHmm
 * (202612142359 is 14 Dec 2026, 11:59 pm), which is shown as a date in each
 * language. Anything else is shown exactly as written, in both.
 */
export function maintenanceUntil(): { en: string; zh: string } | null {
  const until = process.env.MAINTENANCE_UNTIL?.trim();
  if (!until) return null;
  const m = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})$/.exec(until);
  if (!m) return { en: until, zh: until };
  const [year, month, day, hour, minute] = m.slice(1).map(Number);
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) {
    return { en: until, zh: until };
  }
  const mm = String(minute).padStart(2, "0");
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return {
    en: `${day} ${MONTHS[month - 1]} ${year}, ${h12}:${mm} ${hour < 12 ? "am" : "pm"}`,
    zh: `${year}年${month}月${day}日 ${String(hour).padStart(2, "0")}:${mm}`,
  };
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
