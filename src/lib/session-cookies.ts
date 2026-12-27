// The login cookie, and when the portal may renew it.
//
// A login is a signed cookie and nothing else: there is no session on the
// server to end, so logging out is only as good as the browser forgetting the
// cookie. Auth.js puts a renewed one on every reply that passes the proxy, and
// that undid logging out in two ways: the log-out reply itself carried both the
// removal and a renewed login, the browser keeping whichever its host sent
// last; and a page still being fetched in the background could answer just
// after, bringing the login back. So the proxy lets a renewal through only when
// a whole page is opened (renewsLogin), and logging out is a plain form post to
// a path the proxy never sees (/logout).
// Free of server imports: the proxy reads it too.

import type { NextRequest, NextResponse } from "next/server";
import { BRANDS } from "@/lib/brand";
import { SESSION_COOKIES } from "@/lib/maintenance";

export function isSessionCookie(name: string): boolean {
  return SESSION_COOKIES.some((c) => name === c || name.startsWith(`${c}.`));
}

/**
 * Whether a request is the browser opening a page, the only kind that may renew
 * the login. Next's own fetches for links and prefetches do not ask for HTML,
 * and server actions are posts.
 */
export function renewsLogin(req: Request): boolean {
  return req.method === "GET" && (req.headers.get("accept") ?? "").includes("text/html");
}

/** Takes the login cookie off a reply, leaving its other cookies alone. */
export function withoutSessionCookies(res: Response): Response {
  const all = res.headers.getSetCookie();
  const kept = all.filter((c) => !isSessionCookie(c.split("=", 1)[0].trim()));
  if (kept.length === all.length) return res;
  const headers = new Headers(res.headers);
  headers.delete("set-cookie");
  for (const c of kept) headers.append("set-cookie", c);
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

/** Has the browser forget every login cookie it sent. */
export function clearSessionCookies(req: NextRequest, res: NextResponse): void {
  for (const { name } of req.cookies.getAll()) {
    if (!isSessionCookie(name)) continue;
    res.cookies.set(name, "", {
      path: "/",
      maxAge: 0,
      secure: name.startsWith("__Secure-"),
      httpOnly: true,
      sameSite: "lax",
    });
  }
}

// The only places logging out may land, so the form's field cannot be used to
// send anyone elsewhere.
const LANDINGS = new Set([
  "/",
  "/login",
  ...Object.values(BRANDS).flatMap((b) => [b.signedOutHome, b.loginPath, `${b.loginPath}/admin`]),
]);

export function logoutLanding(to: unknown): string {
  return typeof to === "string" && LANDINGS.has(to) ? to : "/";
}
