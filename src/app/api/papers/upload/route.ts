import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { auth } from "@/auth";
import { editableSubjects, isStaff } from "@/lib/permissions";
import { MAX_PDF_BYTES, PAPER_BLOB_FOLDER } from "@/lib/papers";
import { papersBlobToken } from "@/lib/papers.server";

/**
 * Hands the browser a short-lived token to upload one PDF straight to Blob.
 *
 * Papers go browser-to-Blob rather than through a server action because
 * Vercel refuses any request body over about 4.5 MB, and a scanned exam paper
 * is often bigger. The token is only for a private PDF inside the papers
 * folder, and only for staff who may add papers to some subject. Which
 * subject it ends up in is checked again when the paper is saved.
 */
export async function POST(request: Request): Promise<Response> {
  const body = (await request.json().catch(() => null)) as HandleUploadBody | null;
  if (!body) return Response.json({ error: "Bad request." }, { status: 400 });

  try {
    const result = await handleUpload({
      // The papers' private store, not the portal's public image store.
      token: papersBlobToken(),
      body,
      request,
      onBeforeGenerateToken: async (pathname) => {
        const session = await auth();
        if (!isStaff(session)) throw new Error("Only staff can upload papers.");
        const editable = await editableSubjects(session);
        if (editable !== null && editable.length === 0) {
          throw new Error("You have no subjects to add papers to.");
        }
        if (!pathname.startsWith(`${PAPER_BLOB_FOLDER}/`) || !pathname.toLowerCase().endsWith(".pdf")) {
          throw new Error("Upload a PDF.");
        }
        return {
          allowedContentTypes: ["application/pdf"],
          maximumSizeInBytes: MAX_PDF_BYTES,
          // Two papers called "Kertas 1.pdf" must not overwrite each other.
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
