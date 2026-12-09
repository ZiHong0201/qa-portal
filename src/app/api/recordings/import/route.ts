import { NextResponse } from "next/server";
import { importRecordingsCsv, importSenderFor } from "@/lib/recordings.server";

/** Biggest body taken - far past any real recordings.csv. */
const MAX_CSV_BYTES = 1_000_000;

/**
 * Lets a program add recordings without signing in: it posts the text of
 * recordings.csv here with `Authorization: Bearer <key>` - a teacher's upload
 * key from /admin/recordings, or the shared RECORDINGS_IMPORT_TOKEN.
 *
 *   curl -X POST https://www.<portal>/api/recordings/import \
 *     -H "Authorization: Bearer <key>" -H "Content-Type: text/csv" \
 *     --data-binary @recordings.csv
 *
 * The key decides the centre the recordings are for, and who sent them.
 */
export async function POST(request: Request) {
  // Each refusal says what went wrong, so whoever is sending can fix it. None
  // of them says anything about any key itself.
  const found = await importSenderFor(request.headers.get("authorization"));
  if (!found.ok) {
    const why = {
      missing:
        "no key arrived. Send it as 'Authorization: Bearer <key>', to the www. address - the address without www redirects, and the redirect drops the key.",
      malformed: "the Authorization header must be 'Bearer <key>'.",
      wrong: "that key is not a working upload key. It may have been revoked or replaced - ask an admin for the current one.",
      noCentre: "the shared token's centre is missing from Master Data.",
    }[found.why];
    return NextResponse.json({ error: `Unauthorized: ${why}` }, { status: found.why === "noCentre" ? 500 : 401 });
  }

  const csv = await request.text();
  if (csv.length > MAX_CSV_BYTES) {
    return NextResponse.json({ error: "Body too large to be recordings.csv." }, { status: 413 });
  }
  if (!csv.trim()) {
    return NextResponse.json({ error: "Send the CSV text as the request body." }, { status: 400 });
  }

  const result = await importRecordingsCsv(csv, "api", found.sender);
  return NextResponse.json(result, { status: result.ok ? 200 : 422 });
}
