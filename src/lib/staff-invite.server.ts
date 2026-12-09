import { createHash, randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import type { Role, StaffInvite } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { MAIL_SETUP_HINT, mailConfigured, sendMail } from "@/lib/mailer";
import { brandForCentreIds, staffLoginPath } from "@/lib/brand.server";
import { MIN_PASSWORD, type Result } from "@/lib/password.server";
import { staffInviteEmail } from "@/lib/account-emails";
import { getCentres } from "@/lib/centres";
import { PORTAL_ORIGIN } from "@/lib/fees";

/**
 * Staff accounts are made by invitation. An admin fills in who the person is
 * and what they may do; the person is emailed a link, and opening it and
 * choosing a password is what creates the account. So nobody but its owner
 * ever knows the password, and an email address typed wrong never turns into
 * an account someone else could pick up.
 */

/** How long an invitation link works. A resend starts the clock again. */
export const INVITE_DAYS = 7;

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export type InviteDetails = {
  name: string;
  email: string;
  role: Extract<Role, "TEACHER" | "ADMIN">;
  subjects: string[];
  centreIds: string[];
};

/** What an invitation will make: its JSON columns read back. */
export function inviteDetails(invite: StaffInvite): InviteDetails {
  const list = (json: string) => {
    try {
      const v: unknown = JSON.parse(json);
      return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
    } catch {
      return [];
    }
  };
  return {
    name: invite.name,
    email: invite.email,
    role: invite.role === "ADMIN" ? "ADMIN" : "TEACHER",
    subjects: list(invite.subjects),
    centreIds: list(invite.centreIds),
  };
}

/**
 * Whether this admin may see and act on an invitation: the super admin
 * (visible null) on any; a centre's admin on one that gives out only their
 * own centres - the same rule as for giving them out in the first place.
 */
export function inviteVisibleTo(visible: string[] | null, invite: StaffInvite): boolean {
  if (visible === null) return true;
  const { centreIds } = inviteDetails(invite);
  return centreIds.length > 0 && centreIds.every((id) => visible.includes(id));
}

/**
 * Records an invitation and emails its link. Inviting an address that already
 * has one waiting replaces it - details and link - so the latest form wins
 * and only the newest link works. Checked by the caller: the admin may give
 * out these centres, and the subjects are real.
 */
export async function inviteStaff(details: InviteDetails, invitedById: string, origin: string): Promise<Result> {
  if (!mailConfigured()) {
    return { error: `Email is not set up on the server (${MAIL_SETUP_HINT}), so the invitation cannot be sent.` };
  }
  if (await prisma.user.findUnique({ where: { email: details.email }, select: { id: true } })) {
    return { error: "An account with that email already exists." };
  }
  const data = {
    name: details.name,
    role: details.role,
    subjects: JSON.stringify(details.subjects),
    centreIds: JSON.stringify(details.centreIds),
    invitedById,
  };
  const token = randomBytes(32).toString("base64url");
  const link = { tokenHash: hashToken(token), expiresAt: inviteExpiry(), sentAt: new Date() };
  const invite = await prisma.staffInvite.upsert({
    where: { email: details.email },
    create: { email: details.email, ...data, ...link },
    update: { ...data, ...link },
  });
  return sendInvite(invite, token, origin);
}

/** A fresh link for a waiting invitation, emailed again; the old one stops working. */
export async function resendInvite(inviteId: string, origin: string): Promise<Result> {
  if (!mailConfigured()) {
    return { error: `Email is not set up on the server (${MAIL_SETUP_HINT}), so the invitation cannot be sent.` };
  }
  const token = randomBytes(32).toString("base64url");
  const invite = await prisma.staffInvite
    .update({
      where: { id: inviteId },
      data: { tokenHash: hashToken(token), expiresAt: inviteExpiry(), sentAt: new Date() },
    })
    .catch(() => null);
  if (!invite) return { error: "This invitation has already been used or cancelled." };
  return sendInvite(invite, token, origin);
}

const inviteExpiry = () => new Date(Date.now() + INVITE_DAYS * 24 * 60 * 60 * 1000);

async function sendInvite(invite: StaffInvite, token: string, origin: string): Promise<Result> {
  try {
    await sendInviteEmail(invite, `${origin}/staff-invite?token=${token}`);
  } catch (e) {
    const why = e instanceof Error ? e.message : String(e);
    console.error("staff invitation email failed:", why);
    return {
      error: `The invitation is saved, but the email could not be sent: ${why}. Try "Resend" on the Staff page.`,
    };
  }
  return { success: `Invitation sent to ${invite.email}.` };
}

export type InviteCheck = { state: "ok"; invite: StaffInvite } | { state: "invalid" | "expired" | "taken" };

/** What a link from an invitation email leads to. */
export async function checkInvite(token: string): Promise<InviteCheck> {
  if (!token) return { state: "invalid" };
  const invite = await prisma.staffInvite.findUnique({ where: { tokenHash: hashToken(token) } });
  if (!invite) return { state: "invalid" };
  if (invite.expiresAt <= new Date()) return { state: "expired" };
  if (await prisma.user.findUnique({ where: { email: invite.email }, select: { id: true } })) {
    return { state: "taken" };
  }
  return { state: "ok", invite };
}

/**
 * Opening the link and choosing a password: creates the account the
 * invitation describes, with that password, and spends the invitation. On
 * success, `login` is the staff login page of the account's brand.
 */
export async function acceptInvite(
  token: string,
  password: string,
  confirm: string
): Promise<Result & { login?: string }> {
  if (password.length < MIN_PASSWORD) return { error: `The password needs at least ${MIN_PASSWORD} characters.` };
  if (password.length > 200) return { error: "That password is too long." };
  if (password !== confirm) return { error: "The two passwords do not match." };

  const check = await checkInvite(token);
  if (check.state !== "ok") return { error: INVITE_PROBLEM[check.state] };
  const details = inviteDetails(check.invite);

  // Subjects or centres removed from master data since the invitation was
  // sent are left out rather than refusing the whole account.
  const [subjects, centres] = await Promise.all([
    prisma.subject.findMany({ where: { name: { in: details.subjects } }, select: { name: true } }),
    prisma.centre.findMany({ where: { id: { in: details.centreIds } }, select: { id: true } }),
  ]);
  const passwordHash = await bcrypt.hash(password, 10);

  try {
    await prisma.$transaction(async (tx) => {
      // Deleting first means the same link opened twice cannot make two accounts.
      const { count } = await tx.staffInvite.deleteMany({ where: { id: check.invite.id } });
      if (!count) throw new Error("gone");
      await tx.user.create({
        data: {
          name: details.name,
          email: details.email,
          passwordHash,
          role: details.role,
          // They chose the password through the emailed link just now.
          verifiedAt: new Date(),
          // Admins edit every subject and keep none (see actions/staff.ts).
          teachingSubjects:
            details.role === "TEACHER" ? { create: subjects.map((s) => ({ subject: s.name })) } : undefined,
          teachingCentres: { create: centres.map((c) => ({ centreId: c.id })) },
        },
      });
    });
  } catch {
    return { error: INVITE_PROBLEM.invalid };
  }

  const brand = await brandForCentreIds(centres.map((c) => c.id));
  return { success: "Your account is ready. Log in with your email and the password you just chose.", login: staffLoginPath(brand) };
}

export const INVITE_PROBLEM: Record<"invalid" | "expired" | "taken", string> = {
  invalid: "This link is not valid. It may have been used already, replaced by a newer one, or copied only in part.",
  expired: `This link has expired - they last ${INVITE_DAYS} days. Ask your admin to send the invitation again.`,
  taken: "An account with this email already exists. Log in with it, or use \"Forgot password?\" on the login page.",
};

/** The invitation email, in the branded layout and the centres' brand. */
async function sendInviteEmail(invite: StaffInvite, link: string) {
  const details = inviteDetails(invite);
  const [brand, centres] = await Promise.all([brandForCentreIds(details.centreIds), getCentres()]);
  const mail = staffInviteEmail(brand, PORTAL_ORIGIN, {
    name: details.name,
    role: details.role,
    centres: centres.filter((c) => details.centreIds.includes(c.id)).map((c) => c.name),
    link,
    expiresAt: invite.expiresAt,
  });
  await sendMail({ to: details.email, fromName: brand.siteName, ...mail });
}
