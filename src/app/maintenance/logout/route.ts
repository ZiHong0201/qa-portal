import { NextResponse, type NextRequest } from "next/server";
import { FRONT_DOORS, isFrontDoorSlug } from "@/lib/front-door";
import { SESSION_COOKIES } from "@/lib/maintenance";

// The maintenance page's log-out button. A plain form post rather than a
// server action: a server action posts back to the address in the bar
// (/dashboard, /mrtan...), which the proxy refuses with a 503 during
// maintenance, and the page then crashed. /maintenance is outside the proxy,
// and this reads nothing from the database - it only clears the session
// cookies (sessions are JWTs, so there is nothing to end server-side).
export async function POST(req: NextRequest) {
  const form = await req.formData().catch(() => null);
  const door = form?.get("door");
  const path = FRONT_DOORS[isFrontDoorSlug(typeof door === "string" ? door : null) ? (door as keyof typeof FRONT_DOORS) : "mrtan"].path;

  // 303: the browser follows with a GET, landing on the maintenance notice.
  const res = NextResponse.redirect(new URL(path, req.nextUrl), 303);
  for (const { name } of req.cookies.getAll()) {
    // A large session is split into session-token.0, .1...
    if (!SESSION_COOKIES.some((prefix) => name.startsWith(prefix))) continue;
    res.cookies.set(name, "", { path: "/", maxAge: 0, secure: name.startsWith("__Secure-"), httpOnly: true, sameSite: "lax" });
  }
  return res;
}
