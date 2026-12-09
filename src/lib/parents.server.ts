import { createHash, randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { sendMail } from "@/lib/mailer";
import { brandForCentreId } from "@/lib/brand.server";
import { childAddedEmail, parentWelcomeEmail, studentWelcomeEmail } from "@/lib/account-emails";
import { PORTAL_ORIGIN } from "@/lib/fees";

// Parents. A parent is a User with role PARENT, linked to their children by
// ParentChild, and only ever reads (/parent). They are matched by email: a
// second child naming the same parent email is added to the account the
// first made. Their account is made the way a student's is - nobody knows the
// password it starts with, and the emailed link sets their own.

type Db = Prisma.TransactionClient | typeof prisma;

/** How long a link to verify an account (and set its password) works. */
export const WELCOME_LINK_DAYS = 7;

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/**
 * A new link to set the password, the /welcome kind, lasting a week. Any
 * earlier link still unused stops working, as with "Forgot password?".
 */
export async function issueWelcomeLink(db: Db, userId: string): Promise<{ token: string; expiresAt: Date }> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + WELCOME_LINK_DAYS * 24 * 60 * 60 * 1000);
  await db.passwordResetToken.updateMany({ where: { userId, usedAt: null }, data: { usedAt: new Date() } });
  await db.passwordResetToken.create({ data: { userId, tokenHash: hashToken(token), expiresAt } });
  return { token, expiresAt };
}

/** A password nobody is told, for an account whose holder sets their own through the emailed link. */
export async function unknownPasswordHash(): Promise<string> {
  return bcrypt.hash(randomBytes(32).toString("base64url"), 10);
}

/** The name is "" when nobody gave one: the parent gives it when they verify (see /welcome). */
export type ParentInput = { name: string; email: string };

const parentSchema = z.object({
  name: z.string().trim().max(100, "The parent's name is too long."),
  email: z.string().trim().toLowerCase().email("Enter a valid parent email."),
});

/**
 * The parent typed on a form, or null when both boxes were left empty (no
 * parent). The email is needed; the name is not - the parent gives it when
 * they verify. The parent's email must not be the student's own.
 */
export function parseParentInput(
  name: unknown,
  email: unknown,
  studentEmail: string
): { parent: ParentInput | null } | { error: string } {
  const n = typeof name === "string" ? name.trim() : "";
  const e = typeof email === "string" ? email.trim() : "";
  if (!n && !e) return { parent: null };
  if (!e) return { error: "Enter the parent's email." };
  const parsed = parentSchema.safeParse({ name: n, email: e });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (parsed.data.email === studentEmail.trim().toLowerCase()) {
    return { error: "The parent's email must be different from the student's." };
  }
  return { parent: parsed.data };
}

/** Why an email cannot be a parent's: it is already a student's or staff's login. Null when it can. */
export async function parentEmailProblem(email: string, db: Db = prisma): Promise<string | null> {
  const user = await db.user.findUnique({ where: { email }, select: { role: true } });
  if (!user || user.role === "PARENT") return null;
  return user.role === "STUDENT"
    ? `${email} is already a student's login, so it cannot also be a parent's. Use another email for the parent.`
    : `${email} is a staff login, so it cannot also be a parent's. Use another email for the parent.`;
}

export class ParentEmailTaken extends Error {}

/**
 * Finds the parent with this email, or makes their account, and links the
 * student to it. For use inside the transaction that makes or changes the
 * student. Throws ParentEmailTaken when the email is a student's or staff's.
 */
export async function linkParentTx(
  tx: Prisma.TransactionClient,
  studentId: string,
  parent: ParentInput
): Promise<{ parentId: string; created: boolean }> {
  const existing = await tx.user.findUnique({ where: { email: parent.email }, select: { id: true, role: true, name: true } });
  if (existing && existing.role !== "PARENT") throw new ParentEmailTaken();
  // A parent still without a name takes one typed now; a name they have is theirs to change.
  if (existing && !existing.name && parent.name) {
    await tx.user.update({ where: { id: existing.id }, data: { name: parent.name } });
  }
  const parentId =
    existing?.id ??
    (
      await tx.user.create({
        data: { name: parent.name, email: parent.email, passwordHash: await unknownPasswordHash(), role: "PARENT" },
        select: { id: true },
      })
    ).id;
  await tx.parentChild.upsert({
    where: { parentId_studentId: { parentId, studentId } },
    create: { parentId, studentId },
    update: {},
  });
  return { parentId, created: !existing };
}

/**
 * Tells a parent about their child's account. Their first child, on an
 * account they have not verified: the link to verify it. A further child: the
 * child-added email - with a new link to verify when they still have not, or
 * else the way to log in. Throws when the email cannot be sent.
 */
export async function sendParentEmail(parentId: string, studentId: string, origin: string): Promise<void> {
  const parent = await prisma.user.findUnique({
    where: { id: parentId },
    select: {
      name: true,
      email: true,
      verifiedAt: true,
      children: {
        orderBy: { createdAt: "asc" },
        select: { student: { select: { id: true, name: true, centreId: true } } },
      },
    },
  });
  const child = parent?.children.find((c) => c.student.id === studentId)?.student;
  if (!parent || !child) throw new Error("The parent is no longer linked to this student.");

  const brand = await brandForCentreId(child.centreId);
  const verify = parent.verifiedAt ? null : await issueWelcomeLink(prisma, parentId);
  const link = verify && `${origin}/welcome?token=${verify.token}`;

  const mail =
    verify && link && parent.children.length === 1
      ? parentWelcomeEmail(brand, PORTAL_ORIGIN, {
          name: parent.name,
          email: parent.email,
          child: child.name,
          link,
          expiresAt: verify.expiresAt,
        })
      : childAddedEmail(brand, PORTAL_ORIGIN, {
          name: parent.name,
          email: parent.email,
          child: child.name,
          children: parent.children.map((c) => c.student.name),
          loginUrl: `${origin}${brand.loginPath}`,
          verify: verify && link ? { link, expiresAt: verify.expiresAt } : null,
        });
  await sendMail({ to: parent.email, fromName: brand.siteName, ...mail });
}

/**
 * Emails a student the link to verify their account - on approval, or sent
 * again by staff. Throws when it cannot be sent.
 */
export async function sendStudentWelcome(
  student: { id: string; name: string; email: string; centreId: string | null },
  askedAt: Date,
  origin: string,
  link?: { token: string; expiresAt: Date }
): Promise<void> {
  const { token, expiresAt } = link ?? (await issueWelcomeLink(prisma, student.id));
  const brand = await brandForCentreId(student.centreId);
  const mail = studentWelcomeEmail(brand, PORTAL_ORIGIN, {
    name: student.name,
    link: `${origin}/welcome?token=${token}`,
    expiresAt,
    askedAt,
  });
  await sendMail({ to: student.email, fromName: brand.siteName, ...mail });
}

/**
 * Sets when an account was verified, the first time its holder chooses their
 * own password. Later changes leave the date alone.
 */
export async function markVerified(db: Db, userId: string): Promise<void> {
  await db.user.updateMany({ where: { id: userId, verifiedAt: null }, data: { verifiedAt: new Date() } });
}

/** A centre to brand an account's emails and link pages by: a student's own, a parent's first child's. */
export async function mailCentreId(user: { id: string; role: string; centreId: string | null }): Promise<string | null> {
  if (user.role !== "PARENT") return user.centreId;
  const first = await prisma.parentChild.findFirst({
    where: { parentId: user.id },
    orderBy: { createdAt: "asc" },
    select: { student: { select: { centreId: true } } },
  });
  return first?.student.centreId ?? null;
}
