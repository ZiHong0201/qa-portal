"use client";

import { useTransition } from "react";
import { deletePaper } from "@/lib/actions/papers";

/** Deletes a paper and its PDFs, after asking - the files cannot be got back. */
export function DeletePaperButton({ paperId, title }: { paperId: string; title: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        if (confirm(`Delete "${title}" and its PDFs? This cannot be undone.`)) {
          start(() => deletePaper(paperId));
        }
      }}
      className="text-red-600 hover:underline disabled:opacity-50"
    >
      {pending ? "Deleting…" : "Delete"}
    </button>
  );
}
