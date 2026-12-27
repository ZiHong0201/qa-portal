import { NextResponse, type NextRequest } from "next/server";
import { clearSessionCookies, logoutLanding } from "@/lib/session-cookies";

// Every log-out button posts here (components/log-out-form.tsx). A plain form
// post rather than a server action: a server action posts to the page's own
// address, where the proxy renews the login on the same reply that removes it
// (lib/session-cookies.ts), and it leaves the pages already opened in the
// browser's memory for the Back button to show again.
export async function POST(req: NextRequest) {
  const form = await req.formData().catch(() => null);
  // 303: the browser follows with a GET, opening the login page afresh. A bare
  // path, so it stays on whichever address it came from: the payment site's
  // log out must not land on the portal.
  const res = new NextResponse(null, {
    status: 303,
    headers: { Location: logoutLanding(form?.get("to")), "Cache-Control": "no-store" },
  });
  clearSessionCookies(req, res);
  return res;
}
