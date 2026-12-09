import type { Brand } from "@/lib/brand";
import { brandedEmail } from "./email-layout";

// The words of the portal's account emails, in the shared branded layout
// (email-layout.ts). Kept apart from the code that sends them, so they can be
// read - and previewed - in one place. In English, as these emails always are.

type MailBrand = Pick<Brand, "key" | "name" | "siteName" | "sub" | "icons" | "logo" | "initials">;
type Mail = { subject: string; html: string; text: string };

const day = (d: Date) =>
  d.toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "Asia/Kuala_Lumpur" });

/** A student's request approved: the link to verify the account, by setting its password. */
export function studentWelcomeEmail(
  brand: MailBrand,
  assetOrigin: string,
  m: { name: string; link: string; expiresAt: Date; askedAt: Date }
): Mail {
  return {
    subject: `${m.name}, verify your ${brand.siteName} account`,
    ...brandedEmail(brand, assetOrigin, {
      preheader: "Verify your account to start using it.",
      heading: "Your account is approved",
      greeting: `Hi ${m.name},`,
      intro: [
        `You asked for an account on ${brand.siteName} on ${day(m.askedAt)}, and your teacher has approved it.`,
        "Verify your account to finish setting it up. You will set the password you log in with.",
      ],
      button: { label: "Verify your account", url: m.link },
      after: [
        `The link works until ${day(m.expiresAt)}, and only once. If it runs out, use "Forgot password?" on the login page to get a new one.`,
        "If you did not ask for this account, you can ignore this email.",
      ],
    }),
  };
}

/**
 * A parent's account made for them, as their first child's request is
 * approved (or staff add them): the link to verify it by setting its password.
 */
export function parentWelcomeEmail(
  brand: MailBrand,
  assetOrigin: string,
  m: { name: string; email: string; child: string; link: string; expiresAt: Date }
): Mail {
  return {
    subject: `Your parent account on ${brand.siteName}`,
    ...brandedEmail(brand, assetOrigin, {
      preheader: `See ${m.child}'s progress on ${brand.siteName}.`,
      heading: "Your parent account is ready",
      greeting: m.name ? `Hi ${m.name},` : "Hello,",
      intro: [
        `${m.child} now has an account on ${brand.siteName}, and we have made a parent account for you alongside it.`,
        `With it you can see ${m.child}'s progress and the subjects they are signed up for. Verify your account to start: you will set the password you log in with.`,
      ],
      button: { label: "Verify your account", url: m.link },
      details: [
        ["Your login email", m.email],
        ["Child", m.child],
      ],
      after: [
        `The link works until ${day(m.expiresAt)}, and only once. If it runs out, use "Forgot password?" on the login page to get a new one.`,
        "If you do not know this child, you can ignore this email.",
      ],
    }),
  };
}

/**
 * Another child added to a parent's account. Carries a fresh link to set the
 * password when the parent has not verified the account yet; otherwise just
 * the way to log in.
 */
export function childAddedEmail(
  brand: MailBrand,
  assetOrigin: string,
  m: {
    name: string;
    email: string;
    child: string;
    children: string[];
    loginUrl: string;
    verify: { link: string; expiresAt: Date } | null;
  }
): Mail {
  return {
    subject: `${m.child} has been added to your parent account`,
    ...brandedEmail(brand, assetOrigin, {
      preheader: `You can now see ${m.child}'s progress too.`,
      heading: "Child added to your account",
      greeting: m.name ? `Hi ${m.name},` : "Hello,",
      intro: [
        `${m.child} now has an account on ${brand.siteName}, and has been added to your parent account.`,
        m.verify
          ? "You have not verified your parent account yet. Verify it now to see your children's progress: you will set the password you log in with."
          : `Log in as usual to see ${m.child}'s progress alongside your other children's.`,
      ],
      button: m.verify ? { label: "Verify your account", url: m.verify.link } : { label: "Log in", url: m.loginUrl },
      details: [
        ["Your login email", m.email],
        [m.children.length > 1 ? "Children" : "Child", m.children.join(", ")],
      ],
      after: [
        ...(m.verify
          ? [`The link works until ${day(m.verify.expiresAt)}, and only once. If it runs out, use "Forgot password?" on the login page to get a new one.`]
          : []),
        "If you do not know this child, reply to this email and let us know.",
      ],
    }),
  };
}

/** A staff invitation: the link that creates the account. */
export function staffInviteEmail(
  brand: MailBrand,
  assetOrigin: string,
  m: { name: string; role: "TEACHER" | "ADMIN"; centres: string[]; link: string; expiresAt: Date }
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
