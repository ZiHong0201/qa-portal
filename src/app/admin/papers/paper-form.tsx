"use client";

import { startTransition, useActionState, useState } from "react";
import Link from "next/link";
import { upload } from "@vercel/blob/client";
import type { FormState } from "@/lib/actions/auth";
import { formatBytes, MAX_PDF_BYTES, PAPER_BLOB_FOLDER, SOURCE_SUGGESTIONS } from "@/lib/papers";

type Initial = {
  title: string;
  grades: string[];
  subject: string;
  year: number;
  source: string;
  paper: string | null;
  notes: string | null;
  fileName: string;
  fileSize: number;
  answersName: string | null;
  answersSize: number | null;
};

/** A Blob pathname for an uploaded PDF: the papers folder, a tidy filename. */
function blobPathFor(file: File): string {
  const base = file.name.replace(/\.pdf$/i, "").replace(/[^A-Za-z0-9._-]+/g, "-").slice(0, 80) || "paper";
  return `${PAPER_BLOB_FOLDER}/${base}.pdf`;
}

function checkPdf(file: File, label: string): string | null {
  if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
    return `The ${label} must be a PDF.`;
  }
  if (file.size > MAX_PDF_BYTES) {
    return `The ${label} is ${formatBytes(file.size)}; the limit is ${formatBytes(MAX_PDF_BYTES)}.`;
  }
  return null;
}

/**
 * Adds or edits a past paper.
 *
 * The PDFs do not travel with the form. They go from the browser straight to
 * Blob storage first (Vercel refuses request bodies over about 4.5 MB, and
 * scans are often bigger), and only their addresses are sent to the server
 * with the rest of the details.
 */
export function PaperForm({
  action,
  initial,
  grades,
  subjects,
  sources,
  submitLabel,
}: {
  action: (prevState: FormState, formData: FormData) => Promise<FormState>;
  initial?: Initial;
  grades: string[];
  subjects: string[];
  /** Sources already in use, offered alongside the standard ones. */
  sources: string[];
  submitLabel: string;
}) {
  const [state, formAction, saving] = useActionState(action, {});
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ label: string; pct: number } | null>(null);
  const [removeAnswers, setRemoveAnswers] = useState(false);

  if (grades.length === 0 || subjects.length === 0) {
    return (
      <p className="rounded-md bg-yellow-50 px-3 py-2 text-sm text-yellow-800">
        Add at least one grade and one subject in{" "}
        <Link href="/admin/master-data" className="underline">
          Master Data
        </Link>{" "}
        before adding a paper.
      </p>
    );
  }

  const busy = saving || progress !== null;
  const suggestions = Array.from(new Set([...SOURCE_SUGGESTIONS, ...sources]));

  async function uploadOne(file: File, label: string): Promise<string> {
    setProgress({ label, pct: 0 });
    const blob = await upload(blobPathFor(file), file, {
      access: "private",
      handleUploadUrl: "/api/papers/upload",
      contentType: "application/pdf",
      // Big scans go up in parallel parts, each retried on its own.
      multipart: file.size > 8 * 1024 * 1024,
      onUploadProgress: ({ percentage }) => setProgress({ label, pct: Math.round(percentage) }),
    });
    return blob.url;
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setUploadError(null);
    const form = e.currentTarget;
    const data = new FormData(form);

    const paperFile = data.get("paperFile");
    const answersFile = data.get("answersFile");
    const paper = paperFile instanceof File && paperFile.size > 0 ? paperFile : null;
    const answers = answersFile instanceof File && answersFile.size > 0 ? answersFile : null;
    // The files themselves never go to the server action.
    data.delete("paperFile");
    data.delete("answersFile");

    if (!paper && !initial) {
      setUploadError("Choose the paper's PDF.");
      return;
    }
    const problem =
      (paper && checkPdf(paper, "paper")) || (answers && checkPdf(answers, "answer scheme"));
    if (problem) {
      setUploadError(problem);
      return;
    }

    try {
      if (paper) {
        data.set("fileUrl", await uploadOne(paper, "Uploading the paper"));
        data.set("fileName", paper.name);
      }
      if (answers) {
        data.set("answersUrl", await uploadOne(answers, "Uploading the answer scheme"));
        data.set("answersName", answers.name);
      }
    } catch (err) {
      setUploadError(
        err instanceof Error && err.message
          ? `Upload failed: ${err.message}`
          : "Upload failed. Check your connection and try again."
      );
      return;
    } finally {
      setProgress(null);
    }

    startTransition(() => formAction(data));
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      {(uploadError ?? state.error) && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {uploadError ?? state.error}
        </p>
      )}

      <div>
        <label className="mb-1 block text-sm font-medium" htmlFor="title">
          Title
        </label>
        <input
          id="title"
          name="title"
          required
          defaultValue={initial?.title}
          placeholder="e.g. SPM Physics 2023 Kertas 2"
          className="w-full rounded-md border border-gray-300 px-3 py-2"
        />
      </div>

      <div className="flex flex-col gap-4 sm:flex-row">
        <div className="flex-1">
          <span className="mb-1 block text-sm font-medium">Forms</span>
          <div className="flex flex-col gap-1 rounded-md border border-gray-300 px-3 py-2">
            {grades.map((g) => (
              <label key={g} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  name="grades"
                  value={g}
                  defaultChecked={initial ? initial.grades.includes(g) : false}
                />
                {g}
              </label>
            ))}
          </div>
        </div>
        <div className="flex flex-1 flex-col gap-4">
          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="subject">
              Subject
            </label>
            <select
              id="subject"
              name="subject"
              required
              defaultValue={initial?.subject ?? subjects[0]}
              className="w-full rounded-md border border-gray-300 px-3 py-2"
            >
              {subjects.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="year">
              Year
            </label>
            <input
              id="year"
              name="year"
              type="number"
              inputMode="numeric"
              required
              min={1990}
              max={new Date().getFullYear() + 1}
              defaultValue={initial?.year ?? new Date().getFullYear()}
              className="w-full rounded-md border border-gray-300 px-3 py-2"
            />
          </div>
        </div>
      </div>
      <p className="-mt-2 text-xs text-gray-500">
        Once released, students in one of these forms (and this subject) will see the paper.
      </p>

      <div className="flex flex-col gap-4 sm:flex-row">
        <div className="flex-[2]">
          <label className="mb-1 block text-sm font-medium" htmlFor="source">
            Source
          </label>
          <input
            id="source"
            name="source"
            required
            list="source-options"
            defaultValue={initial?.source ?? ""}
            placeholder="e.g. SPM, Trial exam (Johor)"
            className="w-full rounded-md border border-gray-300 px-3 py-2"
          />
          <datalist id="source-options">
            {suggestions.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </div>
        <div className="flex-1">
          <label className="mb-1 block text-sm font-medium" htmlFor="paper">
            Paper (optional)
          </label>
          <input
            id="paper"
            name="paper"
            defaultValue={initial?.paper ?? ""}
            placeholder="e.g. Kertas 2"
            className="w-full rounded-md border border-gray-300 px-3 py-2"
          />
        </div>
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium" htmlFor="notes">
          Notes (optional)
        </label>
        <textarea
          id="notes"
          name="notes"
          rows={2}
          defaultValue={initial?.notes ?? ""}
          placeholder="Shown to students under the title"
          className="w-full rounded-md border border-gray-300 px-3 py-2"
        />
      </div>

      <div className="rounded-md border border-gray-200 bg-gray-50 p-3">
        <label className="mb-1 block text-sm font-medium" htmlFor="paperFile">
          Paper PDF
        </label>
        {initial && (
          <p className="mb-1 text-xs text-gray-600">
            Current: {initial.fileName} ({formatBytes(initial.fileSize)}). Choose a file only to
            replace it.
          </p>
        )}
        <input
          id="paperFile"
          name="paperFile"
          type="file"
          accept="application/pdf,.pdf"
          required={!initial}
          className="block w-full text-sm"
        />
      </div>

      <div className="rounded-md border border-gray-200 bg-gray-50 p-3">
        <label className="mb-1 block text-sm font-medium" htmlFor="answersFile">
          Answer scheme PDF (optional)
        </label>
        {initial?.answersName && (
          <div className="mb-1 flex flex-wrap items-center gap-3 text-xs text-gray-600">
            <span>
              Current: {initial.answersName} ({formatBytes(initial.answersSize ?? 0)})
            </span>
            <label className="flex items-center gap-1">
              <input
                type="checkbox"
                name="removeAnswers"
                checked={removeAnswers}
                onChange={(e) => setRemoveAnswers(e.target.checked)}
              />
              Remove it
            </label>
          </div>
        )}
        <input
          id="answersFile"
          name="answersFile"
          type="file"
          accept="application/pdf,.pdf"
          disabled={removeAnswers}
          className="block w-full text-sm disabled:opacity-50"
        />
        <p className="mt-1 text-xs text-gray-500">
          Kept from students until you release it, separately from the paper.
        </p>
      </div>

      {progress && (
        <div>
          <p className="mb-1 text-sm text-gray-600">
            {progress.label}… {progress.pct}%
          </p>
          <div className="h-2 overflow-hidden rounded-full bg-gray-200">
            <div className="h-full bg-sky-500 transition-all" style={{ width: `${progress.pct}%` }} />
          </div>
        </div>
      )}

      <button
        type="submit"
        disabled={busy}
        className="self-start rounded-md bg-sky-600 px-4 py-2 text-white hover:bg-sky-700 disabled:opacity-50"
      >
        {progress ? "Uploading…" : saving ? "Saving…" : submitLabel}
      </button>
    </form>
  );
}
