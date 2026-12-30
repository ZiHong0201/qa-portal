import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { MAIL_SETUP_HINT, mailConfigured } from "@/lib/mailer";
import type { Result } from "@/lib/password.server";
import type { UiLang } from "@/lib/i18n";
import { authText } from "@/lib/text/auth";
import { getGradeNames } from "@/lib/grades";
import {
  ParentEmailTaken,
  issueWelcomeLink,
  linkParentTx,
  parentEmailProblem,
  parseParentInput,
  sendParentEmail,
  sendStudentWelcome,
  unknownPasswordHash,
} from "@/lib/parents.server";

/** Waiting requests at once; past this the form says it is full, so nobody waits for an email that will not come. */
const MAX_PENDING = 1000;

// One schema per language, so its messages come back in the visitor's.
const requestSchemaIn = (t: (typeof authText)[UiLang]) =>
  z
    .object({
      name: z.string().trim().min(1, t.enterName).max(100, t.nameTooLong),
      email: z.string().trim().toLowerCase().email(t.validEmail),
      parentEmail: z.string().trim().toLowerCase().email(t.validParentEmail),
    })
    .refine((d) => d.email !== d.parentEmail, { message: t.parentEmailSame });
const requestSchemas = { en: requestSchemaIn(authText.en), zh: requestSchemaIn(authText.zh) };

/**
 * Records a request for a student account. The answer is the same whether
 * the email is new, already waiting, or already has an account, so the form
 * cannot be used to find out who studies here. Errors are in `lang`, English
 * unless told otherwise; the page has its own words for a request that went.
 */
export async function requestAccount(
  input: {
    name: string;
    email: string;
    /** The centre they attend. Required once any centre exists. */
    centreId: string;
    /** The grade they are in, by name. Required once any grade exists. */
    grade: string;
    /** The parent gives their own name when they verify (see /welcome). */
    parentEmail: string;
  },
  lang: UiLang = "en"
): Promise<Result> {
  const parsed = requestSchemas[lang].safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { name, email, parentEmail } = parsed.data;

  const [user, pending, centre, centreCount, grades] = await Promise.all([
    prisma.user.findUnique({ where: { email }, select: { id: true } }),
    prisma.accountRequest.count(),
    input.centreId ? prisma.centre.findUnique({ where: { id: input.centreId }, select: { id: true } }) : null,
    prisma.centre.count(),
    getGradeNames(),
  ]);
  if (centreCount > 0 && !centre) return { error: authText[lang].selectCentre };
  if (grades.length > 0 && !grades.includes(input.grade)) return { error: authText[lang].selectGrade };
  const centreId = centre?.id ?? null;
  const grade = input.grade || null;
  // Said to everyone alike, so it gives away nothing about the email.
  if (pending >= MAX_PENDING) return { error: authText[lang].requestsFull };
  if (!user) {
    // Asking twice keeps the first request rather than failing on the unique email.
    await prisma.accountRequest.upsert({
      where: { email },
      create: { name, email, centreId, grade, parentEmail },
      update: {},
    });
  }
  return { success: "sent" };
}


const approveSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  grade: z.string().trim().min(1, "Select a grade."),
  subjects: z.array(z.string().trim().min(1)).min(1, "Select at least one subject."),
});

/** Which emails could not be sent on approval: the accounts are made either way. */
export type Unsent = "student" | "parent";

export type ApproveResult = { error: string } | { studentId: string; unsent: Unsent[] };

/**
 * Turns a request into a student account and emails the student a link to
 * choose their password (/welcome) - the same kind of link "Forgot password?"
 * sends, lasting a week. No password is ever sent or known to anyone else.
 *
 * With a parent, the parent is found by email or their account made, the
 * student linked to it, and the parent emailed too: the link to verify their
 * new account, or word that the child has been added to it.
 *
 * The accounts are made even when an email cannot be sent: the approver is
 * told which, and can send it again from the student's page; meanwhile the
 * parent sees that the child has not verified their account yet.
 */
export async function approveAccountRequest(
  requestId: string,
  /** centreId is checked against the approver's own centres by the caller. */
  input: {
    name: unknown;
    grade: unknown;
    subjects: unknown[];
    centreId: string | null;
    parentName: unknown;
    parentEmail: unknown;
  },
  portalOrigin: string
): Promise<ApproveResult> {
  const parsed = approveSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { name, grade, subjects } = parsed.data;
  const { centreId } = input;

  if (!mailConfigured()) {
    return { error: `Email is not set up on the server (${MAIL_SETUP_HINT}), so the link cannot be sent.` };
  }

  const request = await prisma.accountRequest.findUnique({ where: { id: requestId } });
  if (!request) return { error: "This request has already been dealt with." };

  const parentInput = parseParentInput(input.parentName, input.parentEmail, request.email);
  if ("error" in parentInput) return parentInput;
  const { parent } = parentInput;

  const [existing, gradeExists, subjectCount, centreExists, parentProblem] = await Promise.all([
    prisma.user.findUnique({ where: { email: request.email }, select: { id: true } }),
    prisma.grade.findUnique({ where: { name: grade } }),
    prisma.subject.count({ where: { name: { in: subjects } } }),
    centreId ? prisma.centre.findUnique({ where: { id: centreId }, select: { id: true } }) : true,
    parent ? parentEmailProblem(parent.email) : null,
  ]);
  if (existing) return { error: "An account with this email already exists. Reject the request instead." };
  if (!centreExists) return { error: "Select a valid centre." };
  if (!gradeExists) return { error: "Select a valid grade." };
  if (subjectCount !== subjects.length) return { error: "Select valid subjects." };
  if (parentProblem) return { error: parentProblem };

  // Nobody is told this password, so nobody can log in with it: the student
  // chooses their own through the link emailed below.
  const passwordHash = await unknownPasswordHash();

  let made: { studentId: string; link: { token: string; expiresAt: Date }; parentId: string | null };
  try {
    made = await prisma.$transaction(async (tx) => {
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
      const link = await issueWelcomeLink(tx, student.id);
      const linked = parent ? await linkParentTx(tx, student.id, parent) : null;
      return { studentId: student.id, link, parentId: linked?.parentId ?? null };
    });
  } catch (e) {
    // Someone made that email a student's or staff's login a moment ago.
    if (e instanceof ParentEmailTaken && parent) return { error: (await parentEmailProblem(parent.email)) ?? "Try again." };
    return { error: "This request has already been dealt with." };
  }

  const unsent: Unsent[] = [];
  try {
    await sendStudentWelcome(
      { id: made.studentId, name, email: request.email, centreId },
      request.createdAt,
      portalOrigin,
      made.link
    );
  } catch (e) {
    console.error("account approval email failed:", e instanceof Error ? e.message : e);
    unsent.push("student");
  }
  if (made.parentId) {
    try {
      await sendParentEmail(made.parentId, made.studentId, portalOrigin);
    } catch (e) {
      console.error("parent email failed:", e instanceof Error ? e.message : e);
      unsent.push("parent");
    }
  }
  return { studentId: made.studentId, unsent };
}

export async function rejectAccountRequest(requestId: string): Promise<void> {
  await prisma.accountRequest.deleteMany({ where: { id: requestId } });
}
