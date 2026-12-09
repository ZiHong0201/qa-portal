import { createHash, randomBytes } from "crypto";
import { headers } from "next/headers";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { loginLimitCleared } from "@/lib/login-limit.server";
import { sendMail } from "@/lib/mailer";
import { brandForCentreId } from "@/lib/brand.server";
import { passwordResetEmail } from "@/lib/account-emails";
import { PORTAL_ORIGIN, isPaymentHost } from "@/lib/fees";
import type { UiLang } from "@/lib/i18n";
import { getUiLang } from "@/lib/i18n.server";
import { authText } from "@/lib/text/auth";
import { mailCentreId, markVerified } from "@/lib/parents.server";

export type Result = { error?: string; success?: string };

export const MIN_PASSWORD = 8;
const RESET_LINK_MINUTES = 60;
/** Requests per account per hour; more are quietly not sent. */
const RESETS_PER_HOUR = 3;

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/**
 * The language for the login page, its companions and their actions: the
 * visitor's choice, except on the payment site, which is the admin's and
 * stays in English.
 */
export async function authLang(): Promise<UiLang> {
  return isPaymentHost((await headers()).get("host")) ? "en" : getUiLang();
}

function checkNew(password: string, confirm: string, lang: UiLang): string | null {
  const t = authText[lang];
  if (password.length < MIN_PASSWORD) return t.needsMin(MIN_PASSWORD);
  if (password.length > 200) return t.passwordTooLong;
  if (password !== confirm) return t.noMatch;
  return null;
}

// ---- changing it while logged in --------------------------------------------

export async function changePassword(
  userId: string,
  current: string,
  password: string,
  confirm: string,
  lang: UiLang = "en"
): Promise<Result> {
  const t = authText[lang];
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { passwordHash: true } });
  if (!user) return { error: t.accountNotFound };
  if (!(await bcrypt.compare(current, user.passwordHash))) return { error: t.currentWrong };
  const problem = checkNew(password, confirm, lang);
  if (problem) return { error: problem };
  if (await bcrypt.compare(password, user.passwordHash)) {
    return { error: t.samePassword };
  }
  // Their own choice now, so no longer one they were given.
  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash: await bcrypt.hash(password, 10), mustChangePassword: false },
  });
  // Their own password at last: the account is theirs (see User.verifiedAt).
  await markVerified(prisma, userId);
  // A reset link asked for earlier should not still work afterwards.
  await prisma.passwordResetToken.updateMany({ where: { userId, usedAt: null }, data: { usedAt: new Date() } });
  return { success: t.passwordChanged };
}

// ---- forgot password ----------------------------------------------------------

/**
 * Where the link in the email points: the site the request came from, if it is
 * one of ours. Anything else falls back to the portal - a forged Host header
 * must never be able to point a reset link at someone else's site.
 */
export function resetLinkOrigin(host: string | null, proto: string | null): string {
  const name = (host ?? "").split(":")[0];
  const ours =
    name === "exercise-portal.app" ||
    name === "www.exercise-portal.app" ||
    /^qa-portal[a-z0-9-]*\.vercel\.app$/.test(name) ||
    isPaymentHost(host) ||
    name === "localhost" ||
    name.endsWith(".localhost");
  if (!host || !ours) return PORTAL_ORIGIN;
  const scheme = name === "localhost" || name.endsWith(".localhost") ? (proto ?? "http") : "https";
  return `${scheme}://${host}`;
}

/**
 * Emails a reset link to the account with this address, if there is one.
 * Says nothing either way: the page tells everyone the same thing, so it
 * cannot be used to find out who has an account.
 */
export async function requestPasswordReset(emailInput: string, origin: string): Promise<void> {
  const email = emailInput.trim().toLowerCase();
  if (!email) return;
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true, name: true, email: true, centreId: true, role: true } });
  if (!user) return;

  const recent = await prisma.passwordResetToken.count({
    where: { userId: user.id, createdAt: { gt: new Date(Date.now() - 60 * 60 * 1000) } },
  });
  if (recent >= RESETS_PER_HOUR) return;

  const token = randomBytes(32).toString("base64url");
  await prisma.$transaction([
    // Only the newest link works.
    prisma.passwordResetToken.updateMany({ where: { userId: user.id, usedAt: null }, data: { usedAt: new Date() } }),
    prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + RESET_LINK_MINUTES * 60 * 1000),
      },
    }),
  ]);

  const link = `${origin}/reset-password?token=${token}`;
  try {
    // Sent under the student's centre's brand, as the approval email was.
    const brand = await brandForCentreId(await mailCentreId(user));
    const mail = passwordResetEmail(brand, PORTAL_ORIGIN, { name: user.name, link, minutes: RESET_LINK_MINUTES });
    await sendMail({ to: user.email, fromName: brand.siteName, ...mail });
  } catch (e) {
    // Logged for the admin, not shown: the page says the same thing regardless.
    console.error("password reset email failed:", e instanceof Error ? e.message : e);
  }
}

/** Whose account a link is for - used or not, so its page wears their centre's look. */
export async function resetTokenOwner(
  token: string
): Promise<{ name: string; email: string; role: string; centreId: string | null } | null> {
  if (!token) return null;
  const row = await prisma.passwordResetToken.findUnique({ where: { tokenHash: hashToken(token) } });
  if (!row) return null;
  const user = await prisma.user.findUnique({
    where: { id: row.userId },
    select: { id: true, name: true, email: true, role: true, centreId: true },
  });
  // A parent has no centre of their own: their first child's look.
  return user && { name: user.name, email: user.email, role: user.role, centreId: await mailCentreId(user) };
}

/** Whether a link can still be used - to show the form, or say why not. */
export async function checkResetToken(token: string): Promise<"ok" | "invalid" | "expired" | "used"> {
  if (!token) return "invalid";
  const row = await prisma.passwordResetToken.findUnique({ where: { tokenHash: hashToken(token) } });
  if (!row) return "invalid";
  if (row.usedAt) return "used";
  if (row.expiresAt < new Date()) return "expired";
  return "ok";
}

export async function resetPassword(
  token: string,
  password: string,
  confirm: string,
  lang: UiLang = "en",
  /** Saved with the password: a parent's name, given on the verify page. */
  name?: string
): Promise<Result> {
  const t = authText[lang];
  const problem = checkNew(password, confirm, lang);
  if (problem) return { error: problem };
  const state = await checkResetToken(token);
  if (state === "used") return { error: t.linkUsed };
  if (state === "expired") return { error: t.linkExpired };
  if (state !== "ok") return { error: t.linkInvalid };

  const passwordHash = await bcrypt.hash(password, 10);
  // Spending the token and setting the password together, and only if the
  // token is still unspent - two clicks at once cannot both succeed.
  const done = await prisma.$transaction(async (tx) => {
    const row = await tx.passwordResetToken.findUnique({ where: { tokenHash: hashToken(token) } });
    if (!row) return false;
    const { count } = await tx.passwordResetToken.updateMany({
      where: { id: row.id, usedAt: null, expiresAt: { gt: new Date() } },
      data: { usedAt: new Date() },
    });
    if (!count) return false;
    // A new password also lifts any login lock - the reset is the way out of one.
    await tx.user.update({
      where: { id: row.userId },
      data: { passwordHash, ...loginLimitCleared, mustChangePassword: false, ...(name ? { name } : {}) },
    });
    await markVerified(tx, row.userId);
    await tx.passwordResetToken.updateMany({ where: { userId: row.userId, usedAt: null }, data: { usedAt: new Date() } });
    return true;
  });
  return done ? { success: t.resetDone } : { error: t.linkUsed };
}
