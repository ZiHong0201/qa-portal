import type { NextRequest } from "next/server";
import { auth } from "@/auth";
import { isSuspended } from "@/lib/suspension";
import { drivePreviewUrl, videoForStaff, videoForStudent } from "@/lib/recordings.server";

const refuse = (status: number, message: string) =>
  new Response(message, { status, headers: { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" } });

/**
 * Where the recording player's frame starts: checks that this person may watch
 * now, then sends the frame on to Drive's player. The page itself only ever
 * holds this address, which is no use to anyone who is not logged in.
 */
export async function GET(req: NextRequest, ctx: RouteContext<"/api/recordings/[id]/video">) {
  // Opened by itself - pasted into the address bar, or "open frame in new
  // tab" - it would lead straight to the Drive page, past the watermark and
  // the checks. Browsers say what a request is for; old ones say nothing.
  const dest = req.headers.get("sec-fetch-dest");
  if (dest && dest !== "iframe") return refuse(403, "Open this recording from the Recordings page.");

  const session = await auth();
  if (!session) return refuse(401, "Log in to watch this recording.");
  const { id } = await ctx.params;
  let video = null;
  if (session.user.role === "STUDENT") {
    if (!(await isSuspended(session.user.id))) video = await videoForStudent(session.user.id, id);
  } else {
    video = await videoForStaff(session, id);
  }
  if (!video) return refuse(404, "This recording isn't available.");

  return new Response(null, {
    status: 302,
    headers: {
      Location: drivePreviewUrl(video.driveFileId),
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}
