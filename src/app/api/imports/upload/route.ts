import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { auth } from "@/auth";
import { canEditSubject, editableSubjects, isStaff } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { IMPORT_BLOB_FOLDER, IMPORT_TYPES, importKind, MAX_IMPORT_BYTES } from "@/lib/exam-import-files";
import { papersBlobToken } from "@/lib/papers.server";

/**
 * Hands the browser a short-lived token to upload one exam paper straight to
 * the private Blob store, as Vercel refuses request bodies over about 4.5 MB.
 * Only for staff who may edit the set named in the path; the import checks
 * that again, and deletes the file once it has read it.
 */
export async function POST(request: Request): Promise<Response> {
  const body = (await request.json().catch(() => null)) as HandleUploadBody | null;
  if (!body) return Response.json({ error: "Bad request." }, { status: 400 });

  try {
    const result = await handleUpload({
      token: papersBlobToken(),
      body,
      request,
      onBeforeGenerateToken: async (pathname) => {
        const session = await auth();
        if (!isStaff(session)) throw new Error("Only staff can import questions.");
        const setId = new RegExp(`^${IMPORT_BLOB_FOLDER}/([^/]+)/[^/]+$`).exec(pathname)?.[1];
        const kind = importKind(pathname);
        if (!setId || !kind) throw new Error("Upload a PDF or Word (.docx) file.");
        const [set, editable] = await Promise.all([
          prisma.questionSet.findUnique({ where: { id: setId }, select: { subject: true } }),
          editableSubjects(session),
        ]);
        if (!set || !canEditSubject(editable, set.subject)) {
          throw new Error("You can't add questions to this set.");
        }
        return {
          allowedContentTypes: [IMPORT_TYPES[kind]],
          maximumSizeInBytes: MAX_IMPORT_BYTES,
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
