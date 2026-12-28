import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { isSuspended } from "@/lib/suspension";
import { ANSWER_PHOTO_FOLDER, MAX_ANSWER_PHOTO_BYTES } from "@/lib/answer-photos";

/**
 * Hands a student's browser a short-lived token to upload one photo of their
 * working straight to Blob.
 *
 * Browser-to-Blob rather than through a server action: Vercel refuses request
 * bodies over about 4.5 MB, and uploads sent this way cost no data transfer.
 * The token only allows a PNG or JPEG under answers/<their own id>/<question id>,
 * for a question that asks for a photo. Which photos end up in the answer is
 * checked again when it is submitted.
 */
export async function POST(request: Request): Promise<Response> {
  const body = (await request.json().catch(() => null)) as HandleUploadBody | null;
  if (!body) return Response.json({ error: "Bad request." }, { status: 400 });

  try {
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname) => {
        const session = await auth();
        if (!session || session.user.role === "PARENT") throw new Error("Log in to upload.");
        if (await isSuspended(session.user.id)) throw new Error("Your account is suspended.");

        const match = new RegExp(`^${ANSWER_PHOTO_FOLDER}/([^/]+)/([^/.]+)\\.(png|jpg)$`).exec(pathname);
        if (!match || match[1] !== session.user.id) throw new Error("Upload refused.");

        const question = await prisma.question.findUnique({
          where: { id: match[2] },
          select: {
            type: true,
            answerMode: true,
            isActive: true,
            questionSet: { select: { isActive: true, isReleased: true } },
          },
        });
        if (
          !question ||
          !question.isActive ||
          !question.questionSet.isActive ||
          !question.questionSet.isReleased ||
          question.type !== "FREE_RESPONSE" ||
          question.answerMode === "TEXT"
        ) {
          throw new Error("This question doesn't take photos.");
        }

        return {
          allowedContentTypes: [match[3] === "png" ? "image/png" : "image/jpeg"],
          maximumSizeInBytes: MAX_ANSWER_PHOTO_BYTES,
          // A retake must never overwrite the photo another tab still shows.
          addRandomSuffix: true,
        };
      },
    });
    return Response.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Upload refused.";
    return Response.json({ error: message }, { status: 400 });
  }
}
