import { put } from "@vercel/blob";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { isSuspended } from "@/lib/suspension";
import { answerPhotoPath, answerPhotoType, MAX_ANSWER_PHOTO_BYTES } from "@/lib/answer-photos";

const refuse = (error: string, status: number) => Response.json({ error }, { status });

/**
 * Takes one photo of a student's working, as the body of the request, and
 * saves it in Blob under answers/<their own id>/<question id>.
 *
 * Through the server, not straight from the browser to Blob: handing a browser
 * its own upload token needs BLOB_READ_WRITE_TOKEN, which the live site does
 * not have (its public store is connected by BLOB_STORE_ID alone). A scan is
 * 20-60 KB, far under Vercel's 4.5 MB limit on a request.
 *
 * Which photos end up in the answer is checked again when it is submitted.
 */
export async function POST(request: Request): Promise<Response> {
  const session = await auth();
  if (!session) return refuse("Log in to upload.", 401);
  const studentId = session.user.id;
  if (session.user.role === "PARENT" || (await isSuspended(studentId))) return refuse("Upload refused.", 403);

  const question = await prisma.question.findUnique({
    where: { id: new URL(request.url).searchParams.get("question") ?? "" },
    select: {
      id: true,
      type: true,
      isActive: true,
      questionSet: { select: { isActive: true, isReleased: true } },
    },
  });
  if (
    !question ||
    !question.isActive ||
    !question.questionSet.isActive ||
    !question.questionSet.isReleased ||
    question.type !== "FREE_RESPONSE"
  ) {
    return refuse("This question doesn't take photos.", 403);
  }

  // Checked before reading it, then again on what really arrived.
  if (Number(request.headers.get("content-length")) > MAX_ANSWER_PHOTO_BYTES) return refuse("Too big.", 413);
  const photo = Buffer.from(await request.arrayBuffer());
  if (photo.length > MAX_ANSWER_PHOTO_BYTES) return refuse("Too big.", 413);
  // By its first bytes, not by what the browser calls it: the store is public.
  const type = answerPhotoType(photo);
  if (!type) return refuse("Not a PNG or JPEG.", 415);

  try {
    const blob = await put(answerPhotoPath(studentId, question.id, type), photo, {
      access: "public",
      contentType: type === "png" ? "image/png" : "image/jpeg",
      // A retake must never overwrite the photo another tab still shows.
      addRandomSuffix: true,
    });
    return Response.json({ url: blob.url });
  } catch (error) {
    // In the logs, so a storage problem is found before a student reports it.
    console.error("Answer photo could not be saved:", error);
    return refuse("The photo could not be saved.", 502);
  }
}
