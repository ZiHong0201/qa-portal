import nodemailer, { type Transporter } from "nodemailer";
import { PAYMENT_SITE_NAME } from "@/lib/fees";

/**
 * Email. Two ways to send, set as environment variables on the Vercel
 * project and never kept in the code:
 *
 *   RESEND_API_KEY      a Resend API key (resend.com). When set, all mail goes
 *                       out through Resend from MAIL_FROM, an address on the
 *                       portal's own domain that Resend has verified - with
 *                       the domain's SPF and DKIM records behind it, mail
 *                       apps trust it, where a centre's name on a Gmail
 *                       address tends to land in junk.
 *   MAIL_FROM           optional; noreply@exercise-portal.app unless set.
 *
 *   GMAIL_USER          otherwise: the Gmail address mail is sent from,
 *   GMAIL_APP_PASSWORD  with a 16-letter App Password made for it in the
 *                       Google account (Security > 2-Step Verification >
 *                       App passwords).
 *
 * Replies to Resend's mail go to MAIL_REPLY_TO, or GMAIL_USER, so they reach
 * a real inbox rather than the no-reply address.
 *
 * Every receipt also goes, as a blind copy, to RECEIPT_COPY_TO.
 */
export const RECEIPT_COPY_TO = process.env.RECEIPT_COPY_TO || "mrzhaosejarah@gmail.com";

const RESEND_API = "https://api.resend.com/emails";

function resendKey(): string {
  return (process.env.RESEND_API_KEY ?? "").replace(/[\s"']/g, "");
}

/** Which way mail goes out, or null when neither is set up. */
export function mailProvider(): "resend" | "gmail" | null {
  if (resendKey()) return "resend";
  if (process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD) return "gmail";
  return null;
}

export function mailConfigured(): boolean {
  return mailProvider() !== null;
}

/** For the "not set up" messages: what to add on Vercel. */
export const MAIL_SETUP_HINT = "RESEND_API_KEY, or GMAIL_USER and GMAIL_APP_PASSWORD";

/**
 * What the server will sign in to Gmail with, for when a login is refused: the
 * address, and only the length of the App Password - which should be 16 -
 * never the password itself.
 */
export function mailSettingsCheck(): { user: string; passwordLength: number } {
  return {
    user: (process.env.GMAIL_USER ?? "").trim(),
    passwordLength: appPassword().length,
  };
}

/**
 * The App Password as Gmail wants it: 16 letters. Google displays it in four
 * groups ("abcd efgh ijkl mnop"), and it tends to be pasted into Vercel with
 * those spaces, or wrapped in quotes as if it were code - neither belongs to it.
 */
function appPassword(): string {
  return (process.env.GMAIL_APP_PASSWORD ?? "").replace(/[\s"'\u201C\u201D\u2018\u2019]/g, "");
}

let transport: Transporter | null = null;

/** For tests: send through a stand-in instead of Gmail. */
export function setTransportForTests(t: Transporter | null) {
  transport = t;
}

export async function sendMail(mail: {
  to: string;
  bcc?: string;
  subject: string;
  html: string;
  text: string;
  /** The sender's display name; receipts go out as YH Ideal Payment. */
  fromName?: string;
}) {
  if (!transport && !mailConfigured()) {
    throw new Error(`Email is not set up yet: ${MAIL_SETUP_HINT} are missing on the server.`);
  }
  const user = (process.env.GMAIL_USER ?? "").trim();
  if (!transport && mailProvider() === "resend") return sendWithResend(mail, user);
  transport ??= nodemailer.createTransport({
    service: "gmail",
    auth: { user, pass: appPassword() },
  });
  const { fromName, ...message } = mail;
  await transport.sendMail({
    from: { name: fromName ?? PAYMENT_SITE_NAME, address: user || "receipts@example.invalid" },
    ...message,
  });
}

/** Resend's HTTP API: one request per email, no SDK needed. */
async function sendWithResend(
  mail: { to: string; bcc?: string; subject: string; html: string; text: string; fromName?: string },
  gmailUser: string
) {
  const address = (process.env.MAIL_FROM || "noreply@exercise-portal.app").trim();
  // Quotes and angle brackets would break the "Name <address>" form.
  const name = (mail.fromName ?? PAYMENT_SITE_NAME).replace(/["<>]/g, "");
  const replyTo = (process.env.MAIL_REPLY_TO || gmailUser).trim();
  const res = await fetch(RESEND_API, {
    method: "POST",
    headers: { Authorization: `Bearer ${resendKey()}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: `"${name}" <${address}>`,
      to: [mail.to],
      ...(mail.bcc ? { bcc: [mail.bcc] } : {}),
      ...(replyTo ? { reply_to: replyTo } : {}),
      subject: mail.subject,
      html: mail.html,
      text: mail.text,
    }),
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { message?: string } | null;
    throw new Error(`Resend refused the email (${res.status}): ${body?.message ?? res.statusText}`);
  }
}
