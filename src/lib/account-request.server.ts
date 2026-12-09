import { createHash, randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { mailConfigured, sendMail } from "@/lib/mailer";
import type { Result } from "@/lib/password.server";
import type { UiLang } from "@/lib/i18n";
import { authText } from "@/lib/text/auth";
import { brandForCentreId } from "@/lib/brand.server";
import { getGradeNames } from "@/lib/grades";
import { studentWelcomeEmail } from "@/lib/account-emails";
import { PORTAL_ORIGIN } from "@/lib/fees";

/** How long the link to choose a password works; "Forgot password?" makes a new one. */
const WELCOME_LINK_DAYS = 7;

/** Waiting requests at once; past this the form quietly stops taking more. */
const MAX_PENDING = 100;

// One schema per language, so its messages come back in the visitor's.
const requestSchemaIn = (t: (typeof authText)[UiLang]) =>
  z.object({
    name: z.string().trim().min(1, t.enterName).max(100, t.nameTooLong),
    email: z.string().trim().toLowerCase().email(t.validEmail),
  });
const requestSchemas = { en: requestSchemaIn(authText.en), zh: requestSchemaIn(authText.zh) };

/**
 * Records a request for a student account. The answer is the same whether
 * the email is new, already waiting, or already has an account, so the form
 * cannot be used to find out who studies here. Messages are in `lang`,
 * English unless told otherwise.
 */
export async function requestAccount(
  nameInput: string,
  emailInput: string,
  lang: UiLang = "en",
  /** The centre they attend. Required once any centre exists. */
  centreInput = "",
  /** The grade they are in, by name. Required once any grade exists. */
  gradeInput = ""
): Promise<Result> {
  const parsed = requestSchemas[lang].safeParse({ name: nameInput, email: emailInput });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { name, email } = parsed.data;

  const [user, pending, centre, centreCount, grades] = await Promise.all([
    prisma.user.findUnique({ where: { email }, select: { id: true } }),
    prisma.accountRequest.count(),
    centreInput ? prisma.centre.findUnique({ where: { id: centreInput }, select: { id: true } }) : null,
    prisma.centre.count(),
    getGradeNames(),
  ]);
  if (centreCount > 0 && !centre) return { error: authText[lang].selectCentre };
  if (grades.length > 0 && !grades.includes(gradeInput)) return { error: authText[lang].selectGrade };
  const centreId = centre?.id ?? null;
  const grade = gradeInput || null;
  if (!user && pending < MAX_PENDING) {
    // Asking twice keeps the first request rather than failing on the unique email.
    await prisma.accountRequest.upsert({ where: { email }, create: { name, email, centreId, grade }, update: {} });
  }
  return { success: authText[lang].requestSent };
}


const approveSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  grade: z.string().trim().min(1, "Select a grade."),
  subjects: z.array(z.string().trim().min(1)).min(1, "Select at least one subject."),
});

/**
 * Turns a request into a student account and emails the student a link to
 * choose their password (/welcome) - the same kind of link "Forgot password?"
 * sends, lasting a week. No password is ever sent or known to anyone else.
 * If the email cannot be sent the account is taken back out and the request
 * left waiting - an account nobody can reach is no use to anyone.
 */
export async function approveAccountRequest(
  requestId: string,
  /** centreId is checked against the approver's own centres by the caller. */
  input: { name: unknown; grade: unknown; subjects: unknown[]; centreId: string | null },
  portalOrigin: string
): Promise<Result> {
  const parsed = approveSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { name, grade, subjects } = parsed.data;
  const { centreId } = input;

  if (!mailConfigured()) {
    return { error: "Email is not set up on the server (GMAIL_USER and GMAIL_APP_PASSWORD), so the link to choose a password cannot be sent." };
  }

  const request = await prisma.accountRequest.findUnique({ where: { id: requestId } });
  if (!request) return { error: "This request has already been dealt with." };

  const [existing, gradeExists, subjectCount, centreExists] = await Promise.all([
    prisma.user.findUnique({ where: { email: request.email }, select: { id: true } }),
    prisma.grade.findUnique({ where: { name: grade } }),
    prisma.subject.count({ where: { name: { in: subjects } } }),
    centreId ? prisma.centre.findUnique({ where: { id: centreId }, select: { id: true } }) : true,
  ]);
  if (existing) return { error: "An account with this email already exists. Reject the request instead." };
  if (!centreExists) return { error: "Select a valid centre." };
  if (!gradeExists) return { error: "Select a valid grade." };
  if (subjectCount !== subjects.length) return { error: "Select valid subjects." };

  // Nobody is told this password, so nobody can log in with it: the student
  // chooses their own through the link emailed below.
  const passwordHash = await bcrypt.hash(randomBytes(32).toString("base64url"), 10);
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + WELCOME_LINK_DAYS * 24 * 60 * 60 * 1000);

  let studentId: string;
  try {
    studentId = await prisma.$transaction(async (tx) => {
      // Deleting first means two approvals at once cannot both get through.
      const { count } = await tx.accountRequest.deleteMany({ where: { id: request.id } });
      if (!count) throw new Error("gone");
      const student = await tx.user.create({
        data: {
          name,
          email: request.email,
          passwordHash,
          role: "STUDENT",
          grade,
          centreId,
          subjects: { create: subjects.map((subject) => ({ subject })) },
        },
        select: { id: true },
      });
      // The same kind of link as "Forgot password?", lasting a week.
      await tx.passwordResetToken.create({
        data: { userId: student.id, tokenHash: createHash("sha256").update(token).digest("hex"), expiresAt },
      });
      return student.id;
    });
  } catch {
    return { error: "This request has already been dealt with." };
  }

  try {
    const brand = await brandForCentreId(centreId);
    const mail = studentWelcomeEmail(brand, PORTAL_ORIGIN, {
      name,
      email: request.email,
      link: `${portalOrigin}/welcome?token=${token}`,
      expiresAt,
      askedAt: request.createdAt,
    });
    await sendMail({ to: request.email, fromName: brand.siteName, ...mail });
  } catch (e) {
    const why = e instanceof Error ? e.message : String(e);
    console.error("account approval email failed:", why);
    await prisma.$transaction([
      prisma.passwordResetToken.deleteMany({ where: { userId: studentId } }),
      prisma.studentSubject.deleteMany({ where: { studentId } }),
      prisma.user.delete({ where: { id: studentId } }),
      prisma.accountRequest.create({
        data: {
          id: request.id,
          name: request.name,
          email: request.email,
          createdAt: request.createdAt,
          centreId: request.centreId,
          grade: request.grade,
        },
      }),
    ]);
    return { error: `The email could not be sent, so no account was made: ${why}` };
  }

  return { success: `Account created for ${name}. A link to choose their password has been emailed to ${request.email}.` };
}

export async function rejectAccountRequest(requestId: string): Promise<void> {
  await prisma.accountRequest.deleteMany({ where: { id: requestId } });
}
