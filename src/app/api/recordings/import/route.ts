import { NextResponse } from "next/server";
import { hasImportToken, importApiEnabled, importRecordingsCsv } from "@/lib/recordings.server";

/** Biggest body taken - far past any real recordings.csv. */
const MAX_CSV_BYTES = 1_000_000;

/**
 * Lets another program add recordings without signing in: it posts the text
 * of recordings.csv here with `Authorization: Bearer $RECORDINGS_IMPORT_TOKEN`.
 *
 *   curl -X POST https://<portal>/api/recordings/import \
 *     -H "Authorization: Bearer <token>" -H "Content-Type: text/csv" \
 *     --data-binary @recordings.csv
 *
 * Without the token configured the route refuses rather than defaulting to
 * open: it puts links in front of students and takes their points.
 */
export async function POST(request: Request) {
  if (!importApiEnabled()) {
    return NextResponse.json({ error: "RECORDINGS_IMPORT_TOKEN is not configured; refusing." }, { status: 503 });
  }
  if (!hasImportToken(request.headers.get("authorization"))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const csv = await request.text();
  if (csv.length > MAX_CSV_BYTES) {
    return NextResponse.json({ error: "Body too large to be recordings.csv." }, { status: 413 });
  }
  if (!csv.trim()) {
    return NextResponse.json({ error: "Send the CSV text as the request body." }, { status: 400 });
  }

  const result = await importRecordingsCsv(csv, "api");
  return NextResponse.json(result, { status: result.ok ? 200 : 422 });
}
