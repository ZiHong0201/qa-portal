import { get } from "@vercel/blob";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { isStaff } from "@/lib/permissions";
import { isSuspended } from "@/lib/suspension";
import { isPaperFile } from "@/lib/papers";
import { papersBlobToken, studentPaperScope } from "@/lib/papers.server";
import { nameForPdf, watermarkPdf } from "@/lib/pdf-watermark.server";
import { recordingWatermark } from "@/lib/recordings";

// Every refusal looks the same, so the response never says whether a paper
// exists but is unreleased, or does not exist at all.
const notFound = () => new Response("Not found", { status: 404 });

/**
 * Opens a paper's PDF, or its answer scheme, for whoever may see it.
 *
 * The files are private blobs: their own URLs open nothing without the store
 * token, so this is the only way in. Staff may open everything. A student may
 * open a released paper in their grade and subjects, and its answer scheme
 * only once that has been released too.
 *
 * A student's copy carries their name on every page, as the class recordings
 * do. Staff get the file as it was uploaded.
 */
export async function GET(_req: Request, ctx: RouteContext<"/api/papers/[id]/[file]">) {
  const { id, file } = await ctx.params;
  if (!isPaperFile(file)) return notFound();

  const session = await auth();
  if (!session) return notFound();

  const studentId = session.user.role === "STUDENT" ? session.user.id : null;
  let paper;
  if (isStaff(session)) {
    paper = await prisma.pastPaper.findUnique({ where: { id } });
  } else if (studentId) {
    if (await isSuspended(studentId)) return notFound();
    const scope = await studentPaperScope(studentId);
    if (!scope) return notFound();
    paper = await prisma.pastPaper.findFirst({ where: { id, ...scope.where } });
    if (paper && file === "answers" && !paper.answersReleased) return notFound();
  }
  if (!paper) return notFound();

  const url = file === "paper" ? paper.fileUrl : paper.answersUrl;
  const name = file === "paper" ? paper.fileName : paper.answersName;
  if (!url) return notFound();

  const blob = await get(url, { access: "private", token: papersBlobToken() });
  if (!blob || blob.statusCode !== 200) return notFound();

  let body = blob.stream;
  if (studentId) {
    const original = await new Response(blob.stream).arrayBuffer();
    let copy: Uint8Array;
    try {
      copy = await watermarkPdf(original, recordingWatermark(nameForPdf(session.user.name, session.user.email)));
    } catch (error) {
      // A file that cannot be marked, such as a password-protected one, still
      // has to open: the student needs the paper. The log says which it was.
      console.error(`Paper ${id} (${file}) went out without a watermark:`, error);
      copy = new Uint8Array(original);
    }
    // Sent as a stream: Vercel refuses a whole body over about 4.5 MB.
    body = new Blob([copy as Uint8Array<ArrayBuffer>]).stream();
  }

  // inline: opens in the browser's own PDF viewer rather than downloading.
  // The filename is ASCII-only in the plain parameter, with the full name in
  // filename* for browsers that read it.
  const safeName = (name ?? `${file}.pdf`).replace(/[^\x20-\x7E]/g, "_").replace(/"/g, "'");
  return new Response(body, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${safeName}"; filename*=UTF-8''${encodeURIComponent(name ?? `${file}.pdf`)}`,
      // Only this person's browser may keep it, and not past a release
      // being taken back.
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
