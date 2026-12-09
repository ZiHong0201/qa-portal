import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { isAdminOnlyPath } from "@/lib/permissions";
import { PORTAL_ORIGIN, isPaymentHost } from "@/lib/fees";
import {
  DOOR_HEADER,
  FRONT_DOORS,
  FRONT_DOOR_COOKIE,
  PAGE_PATH_HEADER,
  frontDoorOfPath,
  isDoorAppPath,
} from "@/lib/front-door";

export default auth((req) => {
  const { nextUrl } = req;
  const isLoggedIn = !!req.auth;
  const role = req.auth?.user?.role;

  // YH-ideal-payment is this same app answering at its own address: its
  // front page is /payment, and the portal's pages are not served there.
  const onPaymentSite = isPaymentHost(req.headers.get("host"));

  // A centre's front door (/mrtan, /yhidealacademy and their request pages):
  // remembered for a year, so the places that need a login page - /, /login,
  // the installed app's start page - send this browser back to its own.
  const door = frontDoorOfPath(nextUrl.pathname);
  if (door && !onPaymentSite) {
    const doorPath = FRONT_DOORS[door].path;
    const page = nextUrl.pathname.slice(doorPath.length);
    let res: NextResponse;
    if (!isDoorAppPath(page)) {
      res = NextResponse.next();
    } else if (!isLoggedIn) {
      // A student's page under their centre's address: logged out, to that
      // centre's own login page, and back here after.
      const loginUrl = new URL(doorPath, nextUrl);
      loginUrl.searchParams.set("callbackUrl", nextUrl.pathname + nextUrl.search);
      res = NextResponse.redirect(loginUrl);
    } else {
      // ...logged in, the page itself, the address bar unchanged. The page
      // learns which door it came through, to move anyone at another
      // centre's address to their own (keepToOwnAddress).
      res = NextResponse.rewrite(new URL(page + nextUrl.search, nextUrl), {
        request: { headers: pageHeaders(req.headers, door, page + nextUrl.search) },
      });
    }
    res.cookies.set(FRONT_DOOR_COOKIE, door, {
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
      sameSite: "lax",
      httpOnly: true,
      secure: nextUrl.protocol === "https:",
    });
    return res;
  }

  const isAdminRoute = nextUrl.pathname.startsWith("/admin");
  const isDashboardRoute = nextUrl.pathname.startsWith("/dashboard");
  const isParentRoute = nextUrl.pathname === "/parent" || nextUrl.pathname.startsWith("/parent/");

  if (onPaymentSite && (isAdminRoute || isDashboardRoute || isParentRoute)) {
    return NextResponse.redirect(new URL(nextUrl.pathname + nextUrl.search, PORTAL_ORIGIN));
  }
  const isPaymentRoute =
    nextUrl.pathname === "/payment" ||
    nextUrl.pathname.startsWith("/payment/") ||
    (onPaymentSite && nextUrl.pathname === "/");

  // Fees are the admin's alone - not a teacher's, and never a student's.
  if (isPaymentRoute) {
    if (!isLoggedIn) {
      const loginUrl = new URL("/login", nextUrl);
      loginUrl.searchParams.set("callbackUrl", nextUrl.pathname);
      return NextResponse.redirect(loginUrl);
    }
    if (role !== "ADMIN") {
      const home = role === "TEACHER" ? "/admin" : role === "PARENT" ? "/parent" : "/dashboard";
      return NextResponse.redirect(new URL(home, onPaymentSite ? PORTAL_ORIGIN : nextUrl));
    }
    if (onPaymentSite && nextUrl.pathname === "/") {
      return NextResponse.rewrite(new URL("/payment", nextUrl));
    }
    return;
  }

  if ((isAdminRoute || isDashboardRoute || isParentRoute) && !isLoggedIn) {
    const loginUrl = new URL("/login", nextUrl);
    loginUrl.searchParams.set("callbackUrl", nextUrl.pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Students and parents never reach /admin at all.
  if (isAdminRoute && role !== "ADMIN" && role !== "TEACHER") {
    return NextResponse.redirect(new URL(role === "PARENT" ? "/parent" : "/dashboard", nextUrl));
  }

  // A parent's pages are theirs alone; anyone else goes to their own home.
  if (isParentRoute && role !== "PARENT") {
    return NextResponse.redirect(new URL(role === "ADMIN" || role === "TEACHER" ? "/admin" : "/dashboard", nextUrl));
  }

  // Teachers reach /admin but not the parts that configure the portal. This
  // has to be checked per path rather than at the layout, because the layout
  // now admits both roles - without it a teacher could simply type
  // /admin/reset and be let straight through.
  if (isAdminRoute && role === "TEACHER" && isAdminOnlyPath(nextUrl.pathname)) {
    return NextResponse.redirect(new URL("/admin", nextUrl));
  }

  // A student's page at its bare address (/dashboard...): the page moves a
  // student to their centre's address. Always set here, so a header sent by
  // the browser itself never reaches the page.
  if (!onPaymentSite && isDoorAppPath(nextUrl.pathname)) {
    return NextResponse.next({
      request: { headers: pageHeaders(req.headers, null, nextUrl.pathname + nextUrl.search) },
    });
  }
});

/** The request's headers, with what keepToOwnAddress reads set by us alone. */
function pageHeaders(incoming: Headers, door: string | null, page: string): Headers {
  const headers = new Headers(incoming);
  if (door) headers.set(DOOR_HEADER, door);
  else headers.delete(DOOR_HEADER);
  headers.set(PAGE_PATH_HEADER, page);
  return headers;
}

export const config = {
  // "/" for the payment site's front page; on the portal it passes straight through.
  // The front doors, to remember which one a browser came through.
  // /account, to tell its page which address it was reached at.
  matcher: [
    "/",
    "/dashboard/:path*",
    "/account",
    "/admin/:path*",
    "/parent/:path*",
    "/payment/:path*",
    "/mrtan/:path*",
    "/yhidealacademy/:path*",
  ],
};
