"use client";

import { startTransition, useActionState, useState } from "react";
import { upload } from "@vercel/blob/client";
import type { FormState } from "@/lib/actions/auth";
import { IMPORT_TYPES, importFolder, importKind, MAX_IMPORT_BYTES } from "@/lib/exam-import-files";

/**
 * The file goes from the browser straight to private storage (Vercel refuses
 * request bodies over about 4.5 MB); the import is then given its address.
 */
export function ImportForm({
  action,
  setId,
}: {
  action: (prevState: FormState, formData: FormData) => Promise<FormState>;
  setId: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const error = uploadError ?? (progress === null && !pending ? state.error : null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setUploadError(null);
    const data = new FormData(e.currentTarget);
    const file = data.get("examFile");
    data.delete("examFile");

    if (!(file instanceof File) || file.size === 0) return setUploadError("Choose a file.");
    const kind = importKind(file.name);
    if (!kind) return setUploadError("Choose a PDF or Word (.docx) file.");
    if (file.size > MAX_IMPORT_BYTES) return setUploadError("That file is too large (max 30MB).");

    const base =
      file.name.replace(/\.[^.]+$/, "").replace(/[^A-Za-z0-9_-]+/g, "-").slice(0, 80) || "paper";
    setProgress(0);
    // The last progress report can arrive after the upload is done.
    let uploading = true;
    try {
      const blob = await upload(`${importFolder(setId)}${base}.${kind}`, file, {
        access: "private",
        handleUploadUrl: "/api/imports/upload",
        contentType: IMPORT_TYPES[kind],
        multipart: file.size > 8 * 1024 * 1024,
        onUploadProgress: ({ percentage }) => {
          if (uploading) setProgress(Math.round(percentage));
        },
      });
      data.set("fileUrl", blob.url);
      data.set("fileName", file.name);
    } catch (err) {
      setUploadError(
        err instanceof Error && err.message
          ? `Upload failed: ${err.message}`
          : "Upload failed. Check your connection and try again."
      );
      return;
    } finally {
      uploading = false;
      setProgress(null);
    }
    startTransition(() => formAction(data));
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      {error && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
      )}

      <div>
        <label className="mb-1 block text-sm font-medium" htmlFor="examFile">
          Exam paper (PDF or Word .docx)
        </label>
        <input
          id="examFile"
          name="examFile"
          type="file"
          required
          accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          className="w-full rounded-md border border-gray-300 px-3 py-2"
        />
        <p className="mt-1 text-xs text-gray-500">Up to 30MB.</p>
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium" htmlFor="defaultMarks">
          Default marks
        </label>
        <input
          id="defaultMarks"
          name="defaultMarks"
          type="number"
          min={1}
          max={1000}
          defaultValue={1}
          className="w-32 rounded-md border border-gray-300 px-3 py-2"
        />
        <p className="mt-1 text-xs text-gray-500">
          Used for any question that doesn&apos;t state its own marks in the paper.
        </p>
      </div>

      <button
        type="submit"
        disabled={pending || progress !== null}
        className="self-start rounded-md bg-sky-600 px-4 py-2 text-white hover:bg-sky-700 disabled:opacity-50"
      >
        {progress !== null
          ? `Uploading… ${progress}%`
          : pending
            ? "Extracting questions… this can take a minute"
            : "Import questions"}
      </button>

      <p className="text-sm text-gray-500">
        Imported questions are added as <strong>inactive drafts</strong> so you can review each
        one — the AI may misread text or guess the wrong correct answer — before activating it
        for students.
      </p>
    </form>
  );
}
