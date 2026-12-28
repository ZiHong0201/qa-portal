"use client";

import { useActionState } from "react";
import { endFreeForStudent, makeFreeForStudent } from "@/lib/actions/recordings";
import { SubmitButton } from "@/components/submit-button";

/** Students whose recordings cost nothing, such as a test account. */
export function FreeStudentsForm({
  centreId,
  students,
}: {
  centreId: string;
  students: { id: string; name: string; email: string }[];
}) {
  const [state, formAction, pending] = useActionState(makeFreeForStudent, {});
  return (
    <div className="text-sm">
      <p className="mb-2 text-xs text-gray-500">They get any recording for 0 points. Everyone else pays the prices above.</p>
      {students.length > 0 && (
        <ul className="mb-2 divide-y divide-gray-100 rounded-md border border-gray-200">
          {students.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
              <span>
                {s.name} <span className="text-xs text-gray-500">{s.email}</span>
              </span>
              <form action={endFreeForStudent.bind(null, centreId, s.id)}>
                <SubmitButton pendingText="Removing…" className="text-xs text-rose-700 hover:underline">
                  Remove
                </SubmitButton>
              </form>
            </li>
          ))}
        </ul>
      )}
      <form action={formAction} className="flex flex-wrap items-center gap-2">
        <input type="hidden" name="centreId" value={centreId} />
        <input
          name="email"
          type="email"
          required
          aria-label="Student's login email"
          placeholder="Student's login email"
          className="w-72 max-w-full rounded-md border border-gray-300 px-3 py-1.5"
        />
        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-sky-600 px-3 py-1.5 text-white hover:bg-sky-700 disabled:opacity-50"
        >
          {pending ? "Adding…" : "Make free"}
        </button>
        {state.error && <p className="text-xs text-rose-700">{state.error}</p>}
        {state.success && <p className="text-xs text-green-700">{state.success}</p>}
      </form>
    </div>
  );
}
