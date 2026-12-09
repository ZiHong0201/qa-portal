import type { Brand } from "@/lib/brand";
import { brandedEmail } from "./email-layout";

// The words of the portal's account emails, in the shared branded layout
// (email-layout.ts). Kept apart from the code that sends them, so they can be
// read - and previewed - in one place. In English, as these emails always are.

type MailBrand = Pick<Brand, "key" | "name" | "siteName" | "sub" | "icons">;
type Mail = { subject: string; html: string; text: string };

const day = (d: Date) =>
  d.toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "Asia/Kuala_Lumpur" });

/** A student's request approved: the link to choose their password. */
export function studentWelcomeEmail(
  brand: MailBrand,
  assetOrigin: string,
  m: { name: string; email: string; link: string; expiresAt: Date; askedAt: Date }
): Mail {
  return {
    subject: `${m.name}, your ${brand.siteName} account is ready`,
    ...brandedEmail(brand, assetOrigin, {
      preheader: "Choose your password to start using your account.",
      heading: "Your account is approved",
      greeting: `Hi ${m.name},`,
      intro: [
        `You asked for an account on ${brand.siteName} on ${day(m.askedAt)}, and your teacher has approved it.`,
        "Choose your password to finish setting it up. You will log in with your email and this password.",
      ],
      button: { label: "Choose my password", url: m.link },
      details: [["Email", m.email]],
      after: [
        `The link works until ${day(m.expiresAt)}, and only once. If it runs out, use "Forgot password?" on the login page to get a new one.`,
        "If you did not ask for this account, you can ignore this email.",
      ],
    }),
  };
}

/** A staff invitation: the link that creates the account. */
export function staffInviteEmail(
  brand: MailBrand,
  assetOrigin: string,
  m: { name: string; email: string; role: "TEACHER" | "ADMIN"; centres: string[]; link: string; expiresAt: Date }
): Mail {
  const what = m.role === "ADMIN" ? "an admin" : "a teacher";
  return {
    subject: `${m.name}, set up your ${brand.siteName} staff account`,
    ...brandedEmail(brand, assetOrigin, {
      preheader: `You have been invited as ${what}. Choose your password to create your account.`,
      heading: "You're invited to join as staff",
      greeting: `Hi ${m.name},`,
      intro: [
        `You have been invited to ${brand.siteName} as ${what}.`,
        "Choose your password to create your account. It is made when you do, and only you will know the password.",
      ],
      button: { label: "Create my account", url: m.link },
      details: [
        ["Email", m.email],
        ["Role", m.role === "ADMIN" ? "Admin" : "Teacher"],
        ...(m.centres.length ? ([["Centre", m.centres.join(", ")]] as [string, string][]) : []),
      ],
      after: [
        `The link works until ${day(m.expiresAt)}, and only once. If it runs out, ask your admin to send the invitation again.`,
        "If you were not expecting this, you can ignore this email and no account will be made.",
      ],
    }),
  };
}

/** "Forgot password?": the link to choose a new one. */
export function passwordResetEmail(
  brand: MailBrand,
  assetOrigin: string,
  m: { name: string; link: string; minutes: number }
): Mail {
  return {
    subject: "Reset your password",
    ...brandedEmail(brand, assetOrigin, {
      preheader: "Someone asked to reset the password for your account.",
      heading: "Reset your password",
      greeting: `Hi ${m.name},`,
      intro: ["Someone asked to reset the password for your account. To choose a new one, use the button below."],
      button: { label: "Reset my password", url: m.link },
      after: [
        `The link works once and expires in ${m.minutes} minutes.`,
        "If you did not ask for this, ignore this email - your password stays as it is.",
      ],
    }),
  };
}
