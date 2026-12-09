"use client";

import { useActionState } from "react";
import { removeParentAccount, resendParentEmail, unlinkParent } from "@/lib/actions/parents";
import type { Result } from "@/lib/password.server";
import { SubmitButton } from "@/components/submit-button";

function Notice({ state }: { state: Result }) {
  if (state.error) return <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>;
  if (state.success) return <p className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-700">{state.success}</p>;
  return null;
}

/** Takes one child off the parent's account; both accounts stay. */
export function UnlinkChild({ studentId, parentId, childName }: { studentId: string; parentId: string; childName: string }) {
  return (
    <form
      action={unlinkParent.bind(null, studentId, parentId)}
      onSubmit={(e) => {
        if (!confirm(`Take ${childName} off this parent's account? The parent will no longer see ${childName}'s progress.`)) {
          e.preventDefault();
        }
      }}
    >
      <SubmitButton pendingText="Unlinking…" className="text-sm text-gray-600 hover:text-red-600 hover:underline">
        Unlink
      </SubmitButton>
    </form>
  );
}

/**
 * Sending the verify link again, while the parent has not verified, and
 * removing the account - for when the family leaves.
 */
export function ParentActions({
  parentId,
  label,
  resendFor,
  canRemove,
  childCount,
}: {
  parentId: string;
  label: string;
  /** A child of theirs this person can see, for the email to name; null hides the button. */
  resendFor: string | null;
  canRemove: boolean;
  childCount: number;
}) {
  const [resendState, resend] = useActionState<Result, FormData>(
    () => (resendFor ? resendParentEmail(resendFor, parentId) : Promise.resolve({})),
    {}
  );
  const [removeState, remove] = useActionState<Result, FormData>(() => removeParentAccount(parentId), {});

  return (
    <div className="flex flex-col gap-4">
      {resendFor && (
        <section className="flex flex-col gap-2 rounded-lg border border-gray-200 bg-white p-4">
          <p className="text-sm text-gray-600">This parent has not verified their account yet.</p>
          <Notice state={resendState} />
          <form action={resend}>
            <SubmitButton
              pendingText="Sending…"
              className="rounded-md border border-gray-300 px-3 py-1.5 text-sm hover:bg-gray-50"
            >
              Send the verify link again
            </SubmitButton>
          </form>
        </section>
      )}

      <section className="flex flex-col gap-2 rounded-lg border border-red-200 bg-white p-4">
        <h2 className="font-medium text-red-700">Remove parent account</h2>
        <p className="text-sm text-gray-600">
          For when the family leaves. Removes {label}&apos;s login and their link to{" "}
          {childCount === 1 ? "their child" : "their children"}. The children&apos;s own accounts are not touched.
        </p>
        <Notice state={removeState} />
        {canRemove ? (
          <form
            action={remove}
            onSubmit={(e) => {
              if (!confirm(`Remove ${label}'s parent account? They will no longer be able to log in. This can't be undone.`)) {
                e.preventDefault();
              }
            }}
          >
            <SubmitButton
              pendingText="Removing…"
              className="rounded-md border border-red-300 px-4 py-2 text-sm text-red-600 hover:bg-red-50"
            >
              Remove account
            </SubmitButton>
          </form>
        ) : (
          <p className="text-sm text-amber-800">
            This parent also has a child at a centre you cannot see, so only an admin of both centres can remove the
            account. You can still unlink your own students above.
          </p>
        )}
      </section>
    </div>
  );
}
