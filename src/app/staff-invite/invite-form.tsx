"use client";

import { useActionState } from "react";
import Link from "next/link";
import { acceptStaffInvite } from "@/lib/actions/staff-invite";
import { FORM_THEMES } from "@/components/form-theme";

const { field: FIELD, button: BUTTON } = FORM_THEMES.mrtan;

/** Choosing a password for an invited staff account - which creates it. */
export function StaffInviteForm({ token, email }: { token: string; email: string }) {
  const [state, action, pending] = useActionState(acceptStaffInvite.bind(null, token), {});

  if (state.success) {
    return (
      <div className="flex flex-col gap-4">
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-800">
          {state.success}
        </p>
        <Link href={state.login ?? "/mrtan/admin"} className={`${BUTTON} text-center`}>
          Log in
        </Link>
      </div>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-4">
      {state.error && (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700">
          {state.error}
        </p>
      )}
      <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
        Email
        <input value={email} readOnly autoComplete="username" className={`${FIELD} bg-slate-50 text-slate-600`} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
        Choose a password
        <input name="password" type="password" required minLength={8} autoComplete="new-password" className={FIELD} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
        Password again
        <input name="confirm" type="password" required minLength={8} autoComplete="new-password" className={FIELD} />
      </label>
      <p className="-mt-2 text-xs text-slate-500">At least 8 characters.</p>
      <button disabled={pending} className={BUTTON}>
        {pending ? "Creating your account…" : "Create my account"}
      </button>
    </form>
  );
}
