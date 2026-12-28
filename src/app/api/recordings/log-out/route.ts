import { NextResponse, type NextRequest } from "next/server";
import { BRANDS } from "@/lib/brand";
import { SESSION_COOKIES } from "@/lib/maintenance";

/**
 * The recording player logging out a student who missed an "I'm still
 * watching" check. Here rather than in a server action because the proxy never
 * sees this address: on the ones it does see, it renews the login on the same
 * reply that removes it.
 */
export async function POST(req: NextRequest) {
  const form = await req.formData().catch(() => null);
  const to = form?.get("to");
  const homes = Object.values(BRANDS).map((b) => b.signedOutHome);
  const path = typeof to === "string" && homes.includes(to) ? to : "/";

  // 303: a form's browser follows with a GET, to the login page.
  const res = NextResponse.redirect(new URL(path, req.nextUrl), 303);
  res.headers.set("Cache-Control", "no-store");
  for (const { name } of req.cookies.getAll()) {
    // A large session is split into session-token.0, .1...
    if (!SESSION_COOKIES.some((prefix) => name.startsWith(prefix))) continue;
    res.cookies.set(name, "", { path: "/", maxAge: 0, secure: name.startsWith("__Secure-"), httpOnly: true, sameSite: "lax" });
  }
  return res;
}
