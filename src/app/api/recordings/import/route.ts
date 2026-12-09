import { NextResponse } from "next/server";
import { checkImportToken, importApiEnabled, importRecordingsCsv } from "@/lib/recordings.server";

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
  // Each refusal says what went wrong, so whoever is sending can fix it. None
  // of them says anything about the token itself.
  const check = checkImportToken(request.headers.get("authorization"));
  if (check !== "ok") {
    const why = {
      missing:
        "no token arrived. Send it as 'Authorization: Bearer <token>' to the www. address - the address without www redirects, and the redirect drops the token.",
      malformed: "the Authorization header must be 'Bearer <token>'.",
      wrong: "the token does not match RECORDINGS_IMPORT_TOKEN. Check both copies for a missing or extra character.",
    }[check];
    return NextResponse.json({ error: `Unauthorized: ${why}` }, { status: 401 });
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
