import { NextResponse } from "next/server";
import { autoApproveWaiting } from "@/lib/auto-approve.server";
import { MAX_PER_DAY } from "@/lib/auto-approve";
import { PORTAL_ORIGIN } from "@/lib/fees";

export const maxDuration = 300;

/**
 * Every morning just after 8 AM in Malaysia, when the mail service starts a
 * new day: approves the requests the day before had no room for. See
 * autoApproveWaiting. Vercel Cron sends `Authorization: Bearer $CRON_SECRET`.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json({ error: "CRON_SECRET is not configured; refusing to run." }, { status: 503 });
  }
  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json(await autoApproveWaiting(PORTAL_ORIGIN, MAX_PER_DAY));
}
