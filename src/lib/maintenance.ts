// Maintenance mode: while it is on, students, parents and anyone signed out
// see the maintenance page instead of the portal; staff still reach /admin
// through their own login (/mrtan/admin, /yhidealacademy/admin).
//
// Switched by the super admin on the Master data page, which saves it in
// PortalSetting - no commit or redeploy. Either straight away, or for a one-off
// window (a start and end in Malaysian time) that opens and closes by itself.
// Read by maintenance.server.ts.
//
// The Vercel variables still work, as the way to turn it on when the database
// itself is what is being worked on (they need a redeploy, since Vercel gives
// a deployment the variables it had when it was built):
//   MAINTENANCE_MODE=on              forces it on, whatever the switch says
//   MAINTENANCE_UNTIL=12 Dec, 11pm   when the portal is expected back, shown
//                                    while MAINTENANCE_MODE forces it on
//   MAINTENANCE_REASON=...           the reason shown, likewise
//
// Decided in the proxy before anything signs the visitor in.

import { FRONT_DOORS, type FrontDoorSlug, isFrontDoorSlug } from "@/lib/front-door";

export const MAINTENANCE_PATH = "/maintenance";

/** The session cookies (and their .0, .1... chunks), as Auth.js names them. */
export const SESSION_COOKIES = ["authjs.session-token", "__Secure-authjs.session-token"];

/** The PortalSetting keys: "on" or "off", and the expected-back text. */
export const MAINTENANCE_MODE_KEY = "maintenanceMode";
export const MAINTENANCE_UNTIL_KEY = "maintenanceUntil";
/** A one-off window, as ISO instants: on from start until end, by itself. */
export const MAINTENANCE_START_KEY = "maintenanceStart";
export const MAINTENANCE_END_KEY = "maintenanceEnd";
/**
 * Why the portal is closed, typed by the super admin and shown on the
 * maintenance page exactly as typed, in place of the usual message.
 */
export const MAINTENANCE_REASON_KEY = "maintenanceReason";
export const MAX_MAINTENANCE_REASON = 300;

/** The reason as it is saved: trimmed and cut to length; null if nothing was typed. */
export function cleanMaintenanceReason(raw: string | null | undefined): string | null {
  const text = (raw ?? "").replace(/\r\n?/g, "\n").trim();
  return text.slice(0, MAX_MAINTENANCE_REASON).trim() || null;
}

const MY_OFFSET_MS = 8 * 60 * 60 * 1000;

/** A datetime-local value ("2026-12-22T23:00") read as Malaysian time; null if not one. */
export function parseMalaysianLocal(value: string | null | undefined): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec((value ?? "").trim());
  if (!m) return null;
  const [y, mo, d, h, mi] = m.slice(1).map(Number);
  const date = new Date(Date.UTC(y, mo - 1, d, h, mi) - MY_OFFSET_MS);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** A moment as Malaysian datetime-local text, for an input's value. */
export function toMalaysianLocal(date: Date): string {
  return new Date(date.getTime() + MY_OFFSET_MS).toISOString().slice(0, 16);
}

/** A moment as YYYYMMDDHHmm in Malaysian time, which formatMaintenanceUntil shows as a date. */
export function toMaintenanceUntil(date: Date): string {
  return toMalaysianLocal(date).replace(/\D/g, "");
}

export function switchedOn(value: string | null | undefined): boolean {
  return ["on", "1", "true", "yes"].includes((value ?? "").trim().toLowerCase());
}

/** Whether the Vercel variable forces maintenance on, whatever the switch says. */
export function forcedOnByEnv(): boolean {
  return switchedOn(process.env.MAINTENANCE_MODE);
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * When the portal is expected back, in English and Chinese; null if not given.
 *
 * It may be a Malaysian time written YYYYMMDDHHmm (202612142359 is
 * 14 Dec 2026, 11:59 pm), which is shown as a date in each language.
 * Anything else is shown exactly as written, in both.
 */
export function formatMaintenanceUntil(raw: string | null | undefined): { en: string; zh: string } | null {
  const until = raw?.trim();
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
