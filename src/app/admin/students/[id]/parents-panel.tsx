"use client";

import Link from "next/link";
import { useActionState } from "react";
import { addParent, resendParentEmail, resendStudentVerification, unlinkParent } from "@/lib/actions/parents";
import type { Result } from "@/lib/password.server";
import { SubmitButton } from "@/components/submit-button";

type ParentRow = { id: string; name: string; email: string; verified: boolean; otherChildren: number };

function Notice({ state }: { state: Result }) {
  if (state.error) return <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>;
  if (state.success) return <p className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-700">{state.success}</p>;
  return null;
}

/**
 * Whether the student has verified their account, and their parents: who can
 * see this student's progress at /parent. Staff add a parent by email (making
 * their account if there is none), send their email again, or unlink them.
 */
export function ParentsPanel({
  studentId,
  studentName,
  verified,
  parents,
}: {
  studentId: string;
  studentName: string;
  verified: boolean;
  parents: ParentRow[];
}) {
  const [addState, add] = useActionState(addParent.bind(null, studentId), {});
  const [verifyState, sendVerify] = useActionState<Result, FormData>(() => resendStudentVerification(studentId), {});

  return (
    <div className="mb-8 flex flex-col gap-3 rounded-lg border border-gray-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm">
          Account:{" "}
          {verified ? (
            <span className="font-medium text-green-700">verified</span>
          ) : (
            <span className="font-medium text-amber-700">not verified yet</span>
          )}
        </p>
        {!verified && (
          <form action={sendVerify}>
            <SubmitButton
              pendingText="Sending…"
              className="rounded-md border border-gray-300 px-3 py-1.5 text-sm hover:bg-gray-50"
            >
              Send verification link again
            </SubmitButton>
          </form>
        )}
      </div>
      <Notice state={verifyState} />

      <h2 className="font-medium">Parents</h2>
      {parents.length === 0 ? (
        <p className="text-sm text-gray-500">No parent linked. A parent added here can see {studentName}&apos;s progress.</p>
      ) : (
        <ul className="divide-y divide-gray-100 rounded-md border border-gray-200">
          {parents.map((p) => (
            <ParentItem key={p.id} studentId={studentId} studentName={studentName} parent={p} />
          ))}
        </ul>
      )}

      <form action={add} className="flex flex-col gap-2">
        <Notice state={addState} />
        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-40 flex-1">
            <label className="mb-1 block text-sm font-medium" htmlFor="parentName">
              Parent&apos;s name <span className="font-normal text-gray-500">(optional: they give it when they verify)</span>
            </label>
            <input id="parentName" name="parentName" className="w-full rounded-md border border-gray-300 px-3 py-2" />
          </div>
          <div className="min-w-48 flex-1">
            <label className="mb-1 block text-sm font-medium" htmlFor="parentEmail">
              Parent&apos;s email
            </label>
            <input
              id="parentEmail"
              name="parentEmail"
              type="email"
              required
              className="w-full rounded-md border border-gray-300 px-3 py-2"
            />
          </div>
          <SubmitButton
            pendingText="Adding…"
            className="rounded-md bg-sky-600 px-4 py-2 text-sm text-white hover:bg-sky-700"
          >
            Add parent
          </SubmitButton>
        </div>
        <p className="text-xs text-gray-500">
          An email that already has a parent account gets {studentName} added to it; otherwise a parent account is made
          and they are emailed a link to verify it.
        </p>
      </form>
    </div>
  );
}

function ParentItem({ studentId, studentName, parent }: { studentId: string; studentName: string; parent: ParentRow }) {
  const [state, resend] = useActionState<Result, FormData>(() => resendParentEmail(studentId, parent.id), {});
  return (
    <li className="flex flex-col gap-2 px-3 py-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 text-sm">
          <p className="font-medium">
            <Link href={`/admin/parents/${parent.id}`} className="text-sky-700 hover:underline">
              {parent.name || <span className="italic text-gray-500">Name not given yet</span>}
            </Link>{" "}
            {parent.verified ? (
              <span className="text-xs font-normal text-green-700">verified</span>
            ) : (
              <span className="text-xs font-normal text-amber-700">not verified yet</span>
            )}
          </p>
          <p className="text-gray-500">
            {parent.email}
            {parent.otherChildren > 0 &&
              ` · ${parent.otherChildren} other ${parent.otherChildren === 1 ? "child" : "children"}`}
          </p>
        </div>
        <div className="flex gap-2">
          <form action={resend}>
            <SubmitButton pendingText="Sending…" className="rounded-md border border-gray-300 px-3 py-1.5 text-sm hover:bg-gray-50">
              Send again
            </SubmitButton>
          </form>
          <form
            action={unlinkParent.bind(null, studentId, parent.id)}
            onSubmit={(e) => {
              if (!confirm(`Unlink ${parent.email}? They will no longer see ${studentName}'s progress. No email is sent.`)) {
                e.preventDefault();
              }
            }}
          >
            <SubmitButton
              pendingText="Unlinking…"
              className="rounded-md border border-red-300 px-3 py-1.5 text-sm text-red-600 hover:bg-red-50"
            >
              Unlink
            </SubmitButton>
          </form>
        </div>
      </div>
      <Notice state={state} />
    </li>
  );
}
