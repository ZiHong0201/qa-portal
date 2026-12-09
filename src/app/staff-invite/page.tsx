import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { AuthCard } from "@/components/auth-card";
import { isPaymentHost } from "@/lib/fees";
import { INVITE_PROBLEM, checkInvite, inviteDetails } from "@/lib/staff-invite.server";
import { StaffInviteForm } from "./invite-form";

// The token is in this page's address; no link out of it may carry it to
// another site. "same-origin" rather than "no-referrer": with no referrer at
// all the browser also sends the form's Origin as "null", and Next refuses
// the server action that creates the account.
export const metadata: Metadata = { title: "Set up your staff account", referrer: "same-origin" };

/**
 * Opened from a staff invitation email: the invited person chooses their
 * password here, and that creates their account. In English, like the rest
 * of the staff side.
 */
export default async function StaffInvitePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  if (isPaymentHost((await headers()).get("host"))) notFound();
  const { token = "" } = await searchParams;
  const check = await checkInvite(token);

  if (check.state !== "ok") {
    return (
      <AuthCard title="Set up your staff account" showLanguage={false}>
        <div className="flex flex-col gap-4">
          <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            {INVITE_PROBLEM[check.state]}
          </p>
          {check.state === "taken" && (
            <Link href="/login" className="text-center text-sm font-medium text-sky-700 hover:underline">
              Go to the login page
            </Link>
          )}
        </div>
      </AuthCard>
    );
  }

  const invite = inviteDetails(check.invite);
  return (
    <AuthCard title="Set up your staff account" showLanguage={false}>
      <p className="mb-4 text-sm text-slate-600">
        Hi {invite.name}. Choose the password you will log in with as{" "}
        {invite.role === "ADMIN" ? "an admin" : "a teacher"}. Your account is created when you do.
      </p>
      <StaffInviteForm token={token} email={invite.email} />
    </AuthCard>
  );
}
