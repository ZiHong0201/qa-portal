// Each centre's own address on the portal - exercise-portal.app/mrtan for
// EC, /yhidealacademy for YH Ideal - is its students' front door: their login
// page, and a request page that asks no centre question. The bare address
// itself leads nowhere, so a browser remembers the door it last came through
// (set by the proxy) and the places that need "the login page" - /, /login,
// /request-account, the installed app's start page - send it back there.
// Free of server imports: the proxy reads it too.

export const FRONT_DOORS = {
  mrtan: { path: "/mrtan", centreName: "EC" },
  yhidealacademy: { path: "/yhidealacademy", centreName: "YH Ideal Academy" },
} as const;
export type FrontDoorSlug = keyof typeof FRONT_DOORS;

export const FRONT_DOOR_COOKIE = "front-door";
/** Where a browser that has never been through a door is sent. */
export const DEFAULT_FRONT_DOOR: FrontDoorSlug = "mrtan";

export function isFrontDoorSlug(v: string | undefined | null): v is FrontDoorSlug {
  return !!v && Object.hasOwn(FRONT_DOORS, v);
}

/** The door a request path is under, if any: "/mrtan/request-account" -> mrtan. */
export function frontDoorOfPath(pathname: string): FrontDoorSlug | null {
  const first = pathname.split("/")[1];
  return isFrontDoorSlug(first) ? first : null;
}

// A student's own pages are served under their centre's address too:
// /yhidealacademy/dashboard/sets is /dashboard/sets for a YH Ideal student, so
// a bookmark or a typed address keeps them inside their centre's portal and,
// logged out, brings them to its login page rather than another's. The proxy
// rewrites the prefixed address to the page itself; staff keep the bare one.
const DOOR_APP_PATHS = ["/dashboard", "/account"];

/** A path without its centre's address: "/mrtan/dashboard/sets" -> "/dashboard/sets". */
export function pathWithoutDoor(pathname: string): string {
  const door = frontDoorOfPath(pathname);
  return door ? pathname.slice(FRONT_DOORS[door].path.length) || "/" : pathname;
}

/** A page that lives under a centre's address: /dashboard..., /account. */
export function isDoorAppPath(pathname: string): boolean {
  return DOOR_APP_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

/** Set by the proxy on those pages: the door the address came through, if any. */
export const DOOR_HEADER = "x-front-door";
/** ...and the page's own path and query, without the door. */
export const PAGE_PATH_HEADER = "x-page-path";
