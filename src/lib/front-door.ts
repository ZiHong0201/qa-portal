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
