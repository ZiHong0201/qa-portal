"use client";

import { useActionState, useState } from "react";
import type { FormState } from "@/lib/actions/auth";
import type { CentreOption } from "@/lib/centres";

/**
 * The role picker is spelled out rather than being a dropdown, because it is
 * the one field on this form with consequences the reader may not know. An
 * admin can create more admins, reset the portal and wipe every mark in it;
 * that belongs next to the choice, not in a help page.
 */
const ROLE_OPTIONS = [
  {
    value: "TEACHER",
    label: "Teacher",
    blurb:
      "Writes and marks question sets, manages students and their points, sees integrity signals.",
  },
  {
    value: "ADMIN",
    label: "Admin",
    blurb:
      "Everything a teacher can do, in every subject, plus their centres' gift exchange, announcements, feedback and staff accounts.",
  },
] as const;

export function StaffForm({
  action,
  initial,
  subjects,
  centres,
  submitLabel,
  roleLocked,
  centresLocked,
  allowNoCentre,
}: {
  action: (prevState: FormState, formData: FormData) => Promise<FormState>;
  initial?: { name: string; email: string; role: string; subjects: string[]; centreIds: string[] };
  /** Every subject in master data, to choose a teacher's from. */
  subjects: string[];
  /** The centres the person filling this in may give out. */
  centres: CentreOption[];
  submitLabel: string;
  /** Set when the role must not change - the last admin, or yourself. */
  roleLocked?: string;
  /** Set when the centres must not change - your own account. */
  centresLocked?: string;
  /** Whether "no centre" is allowed - the super admin's choice alone. */
  allowNoCentre?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const [role, setRole] = useState(initial?.role ?? "TEACHER");
  const isEdit = !!initial;

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {state.error && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>
      )}
      <div>
        <label className="mb-1 block text-sm font-medium" htmlFor="name">
          Name
        </label>
        <input
          id="name"
          name="name"
          required
          defaultValue={initial?.name}
          className="w-full rounded-md border border-gray-300 px-3 py-2"
        />
      </div>
      <div>
        <label className="mb-1 block text-sm font-medium" htmlFor="email">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          defaultValue={initial?.email}
          className="w-full rounded-md border border-gray-300 px-3 py-2"
        />
        <p className="mt-1 text-xs text-gray-500">
          {isEdit
            ? "This is what they log in with."
            : "This is what they log in with. The invitation goes here, so check it is right."}
        </p>
      </div>
      {/* A new account has no password field: its owner chooses one from
          the invitation link. Editing keeps the way to set one, for when they
          are locked out and cannot reach their email. */}
      {isEdit && (
        <div>
          <label className="mb-1 block text-sm font-medium" htmlFor="password">
            New password (leave blank to keep current)
          </label>
          <input
            id="password"
            name="password"
            type="password"
            minLength={8}
            className="w-full rounded-md border border-gray-300 px-3 py-2"
          />
          <p className="mt-1 text-xs text-gray-500">
            At least 8 characters. Give it to them yourself; they will be asked to choose their own
            when they next log in.
          </p>
        </div>
      )}

      <fieldset>
        <legend className="mb-1 block text-sm font-medium">Role</legend>
        <div className="flex flex-col gap-2">
          {ROLE_OPTIONS.map((opt) => (
            <label
              key={opt.value}
              className="flex gap-2 rounded-md border border-gray-300 px-3 py-2 has-checked:border-sky-400 has-checked:bg-sky-50"
            >
              <input
                type="radio"
                name="role"
                value={opt.value}
                required
                disabled={!!roleLocked}
                defaultChecked={(initial?.role ?? "TEACHER") === opt.value}
                onChange={() => setRole(opt.value)}
                className="mt-1"
              />
              <span>
                <span className="block text-sm font-medium">{opt.label}</span>
                <span className="block text-xs text-gray-600">{opt.blurb}</span>
              </span>
            </label>
          ))}
        </div>
        {roleLocked && (
          <>
            {/* Disabled inputs submit nothing, so the current role is carried
                by a hidden field - otherwise saving a name change here would
                fail validation on a missing role. */}
            <input type="hidden" name="role" value={initial?.role ?? "TEACHER"} />
            <p className="mt-1 text-xs text-amber-700">{roleLocked}</p>
          </>
        )}
      </fieldset>

      {/* Only teachers are tied to subjects - an admin edits every set - so
          the choice is hidden rather than offered and then ignored. */}
      {role === "TEACHER" && (
        <fieldset>
          <legend className="mb-1 block text-sm font-medium">Subjects they can edit</legend>
          {subjects.length === 0 ? (
            <p className="text-sm text-gray-500">No subjects in master data yet.</p>
          ) : (
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              {subjects.map((s) => (
                <label key={s} className="flex items-center gap-1 text-sm whitespace-nowrap">
                  <input
                    type="checkbox"
                    name="subjects"
                    value={s}
                    defaultChecked={initial?.subjects.includes(s)}
                  />
                  {s}
                </label>
              ))}
            </div>
          )}
          <p className="mt-1 text-xs text-gray-500">
            They can read every question set, but change only the sets in these subjects. With
            none ticked they can change no sets at all.
          </p>
        </fieldset>
      )}

      <fieldset disabled={!!centresLocked}>
          <legend className="mb-1 block text-sm font-medium">
            {role === "TEACHER" ? "Centres they teach at" : "Centres they run"}
          </legend>
          {centres.length === 0 ? (
            <p className="text-sm text-gray-500">No centres in master data yet.</p>
          ) : (
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              {centres.map((c) => (
                <label key={c.id} className="flex items-center gap-1 text-sm whitespace-nowrap">
                  <input
                    type="checkbox"
                    name="centres"
                    value={c.id}
                    // A new account for someone with one centre starts in it.
                    defaultChecked={
                      initial ? initial.centreIds.includes(c.id) : !allowNoCentre && centres.length === 1
                    }
                  />
                  {c.name}
                </label>
              ))}
            </div>
          )}
          {centresLocked ? (
            <p className="mt-1 text-xs text-amber-700">{centresLocked}</p>
          ) : (
            <p className="mt-1 text-xs text-gray-500">
              They see, mark and manage only the students of these centres
              {role === "ADMIN" ? ", and run only these centres' gifts, notices, feedback and staff" : ""}.{" "}
              {allowNoCentre
                ? "With none ticked they see no students at all. Students with no centre yet are seen by you only."
                : "Tick at least one."}
            </p>
          )}
        </fieldset>

      <button
        type="submit"
        disabled={pending}
        className="self-start rounded-md bg-sky-600 px-4 py-2 text-white hover:bg-sky-700 disabled:opacity-50"
      >
        {pending ? (isEdit ? "Saving..." : "Sending...") : submitLabel}
      </button>
    </form>
  );
}
