import { NextResponse } from "next/server";
import { syncRecordings } from "@/lib/recordings.server";

/**
 * Hourly copy of recordings.csv from Google Drive into the portal, so a class
 * recorded tonight can be exchanged for within the hour without anyone
 * pressing a button. The admin page has "Sync now" for the impatient.
 *
 * Vercel Cron sends `Authorization: Bearer $CRON_SECRET`; without the secret
 * configured the route refuses rather than defaulting to open.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json({ error: "CRON_SECRET is not configured; refusing to run." }, { status: 503 });
  }
  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const result = await syncRecordings();
  return NextResponse.json(result, { status: result.ok ? 200 : 500 });
}
