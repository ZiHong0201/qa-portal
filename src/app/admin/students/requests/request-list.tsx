"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, useContext, useRef, useState, useTransition } from "react";
import { approveRequests, type BulkApproveItem, type BulkApproveResult } from "@/lib/actions/account-requests";

type Bulk = {
  /** Why "Approve selected" left a request waiting, by request id. */
  errors: Record<string, string>;
  selected: string[];
  toggle: (requestId: string, on: boolean) => void;
};
const BulkContext = createContext<Bulk>({ errors: {}, selected: [], toggle: () => {} });

/** A row's part in "Approve selected": its select box and its reason for being left. */
export function useBulk(requestId: string) {
  const { errors, selected, toggle } = useContext(BulkContext);
  return {
    error: errors[requestId] as string | undefined,
    selected: selected.includes(requestId),
    setSelected: (on: boolean) => toggle(requestId, on),
  };
}

const APPROVE_FORMS = "form[data-approve-request]";
const idOf = (form: HTMLFormElement) => form.dataset.approveRequest ?? "";
const ticked = (form: HTMLFormElement) => form.querySelectorAll('input[name="subjects"]:checked').length > 0;

/**
 * Wraps the request rows with one button that approves every selected row,
 * reading each row's own form as it stands. A row is chosen with its own
 * select box, so subjects can be ticked on a request that is still held back.
 */
export function RequestList({ ids, children }: { ids: string[]; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const [picked, setPicked] = useState<string[]>([]);
  // The rows with a subject ticked: the ones "Select all" takes.
  const [tickedIds, setTickedIds] = useState<string[]>([]);
  const [result, setResult] = useState<BulkApproveResult | null>(null);
  const [pending, startTransition] = useTransition();

  const forms = () => Array.from(box.current?.querySelectorAll<HTMLFormElement>(APPROVE_FORMS) ?? []);
  // Counted against the rows still listed: they leave as they are approved or rejected.
  const selected = ids.filter((id) => picked.includes(id));
  const eligible = ids.filter((id) => tickedIds.includes(id));
  const allSelected = eligible.length > 0 && eligible.every((id) => selected.includes(id));

  const toggle = (id: string, on: boolean) => setPicked((p) => (on ? [...p.filter((x) => x !== id), id] : p.filter((x) => x !== id)));

  function approveSelected() {
    const chosen = forms().filter((f) => selected.includes(idOf(f)));
    if (!chosen.length) return;
    // Said on the row itself rather than sent off to fail.
    const noSubject = chosen.filter((f) => !ticked(f));
    if (noSubject.length) {
      setResult({ approved: [], errors: Object.fromEntries(noSubject.map((f) => [idOf(f), "Select at least one subject."])) });
      return;
    }
    // The browser's own checks (a name, a real parent email), row by row.
    for (const form of chosen) if (!form.reportValidity()) return;
    if (!confirm(`Approve ${chosen.length} request${chosen.length === 1 ? "" : "s"} and email each student their link?`)) {
      return;
    }
    const items: BulkApproveItem[] = chosen.map((form) => {
      const data = new FormData(form);
      const text = (k: string) => String(data.get(k) ?? "");
      return {
        id: idOf(form),
        name: text("name"),
        grade: text("grade"),
        subjects: data.getAll("subjects").map(String),
        centreId: text("centreId"),
        parentName: text("parentName"),
        parentEmail: text("parentEmail"),
      };
    });
    startTransition(async () => {
      const res = await approveRequests(items);
      setResult(res);
      // Drops the single-approval message from the address, and reloads the list.
      if (res.approved.length) router.replace("/admin/students/requests");
    });
  }

  const unsent = result?.approved.filter((a) => a.unsent.length > 0) ?? [];
  const failed = result ? Object.keys(result.errors).length : 0;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-sky-200 bg-sky-50 px-4 py-3">
        <label className="flex items-center gap-2 text-sm text-sky-900">
          <input
            type="checkbox"
            checked={allSelected}
            disabled={pending}
            onChange={(e) => setPicked(e.target.checked ? eligible : [])}
          />
          Select all with subjects ticked
        </label>
        <button
          type="button"
          onClick={approveSelected}
          disabled={pending || selected.length === 0}
          className="rounded-md bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700 disabled:opacity-50"
        >
          {pending ? "Approving…" : `Approve selected (${selected.length})`}
        </button>
      </div>

      {result && result.approved.length > 0 && (
        <p className="mb-3 rounded-md bg-green-50 px-3 py-2 text-sm text-green-700">
          {result.approved.length} student account{result.approved.length === 1 ? "" : "s"} created. Each student has been
          emailed a link to verify their account and set their password, and each parent has been emailed too.{" "}
          <b>Tell the students to check their Spam folder</b> if the email is not in their inbox.
        </p>
      )}
      {unsent.length > 0 && (
        <div className="mb-3 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
          These accounts were made, but an email could not be sent. Open the student to send it again:
          <ul className="mt-1 list-disc pl-5">
            {unsent.map((a) => (
              <li key={a.studentId}>
                <Link href={`/admin/students/${encodeURIComponent(a.studentId)}`} className="font-medium underline">
                  {a.name}
                </Link>{" "}
                (email to the {a.unsent.join(" and the ")})
              </li>
            ))}
          </ul>
        </div>
      )}
      {failed > 0 && (
        <p className="mb-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {failed} request{failed === 1 ? " was" : "s were"} not approved. The reason is shown on each one below.
        </p>
      )}

      <div
        ref={box}
        onChange={() => setTickedIds(forms().filter(ticked).map(idOf))}
        aria-busy={pending}
        className={`flex flex-col gap-3 ${pending ? "pointer-events-none opacity-60" : ""}`}
      >
        <BulkContext.Provider value={{ errors: result?.errors ?? {}, selected, toggle }}>{children}</BulkContext.Provider>
      </div>
    </div>
  );
}
