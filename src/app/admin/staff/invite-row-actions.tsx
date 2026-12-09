"use client";

import { useActionState } from "react";
import { useRouter } from "next/navigation";
import { cancelStaffInvite, resendStaffInvite } from "@/lib/actions/staff";

/** Resend / cancel for one waiting invitation, reporting back beside its row. */
export function InviteRowActions({ inviteId, email }: { inviteId: string; email: string }) {
  const router = useRouter();
  const [state, run, pending] = useActionState<{ error?: string; success?: string }, "resend" | "cancel">(
    async (_prev, intent) => {
      const result = intent === "resend" ? await resendStaffInvite(inviteId) : await cancelStaffInvite(inviteId);
      if (!result.error) router.refresh();
      return result;
    },
    {}
  );

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex items-center gap-3 text-sm">
        <button
          type="button"
          disabled={pending}
          onClick={() => run("resend")}
          className="text-sky-700 hover:underline disabled:opacity-50"
        >
          Resend
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            if (confirm(`Cancel the invitation to ${email}? Its link will stop working.`)) run("cancel");
          }}
          className="text-red-600 hover:underline disabled:opacity-50"
        >
          Cancel
        </button>
      </div>
      {state.error && <p className="max-w-xs text-right text-xs text-red-600">{state.error}</p>}
      {state.success && <p className="max-w-xs text-right text-xs text-green-700">{state.success}</p>}
    </div>
  );
}
