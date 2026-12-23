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

/** Waiting requests at once; past this the form quietly stops taking more. */
const MAX_PENDING = 100;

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
 * cannot be used to find out who studies here. Messages are in `lang`,
 * English unless told otherwise.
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
  if (!user && pending < MAX_PENDING) {
    // Asking twice keeps the first request rather than failing on the unique email.
    await prisma.accountRequest.upsert({
      where: { email },
      create: { name, email, centreId, grade, parentEmail },
      update: {},
    });
  }
  return { success: authText[lang].requestSent };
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

/**
 * Subjects switched on when a request is approved automatically, by grade.
 * A grade not listed here (Year 6, or any new one) is not auto-approved and
 * waits in the Requests list for a teacher, as before.
 */
const AUTO_APPROVE_SUBJECTS: Record<string, string[]> = {
  "Form 1": ["Science", "Geography", "Mathematics"],
  "Form 2": ["Science", "Geography", "Mathematics"],
  "Form 3": ["Science", "Geography", "Mathematics"],
  "Form 4": ["Biology", "Physics", "Chemistry", "Science", "Add Math"],
  "Form 5": ["Biology", "Physics", "Chemistry", "Science", "Add Math"],
};

/**
 * Auto approvals in any 24 hours, at most. Each approval sends two emails
 * (student and parent) and the mail service allows 100 a day on its free
 * plan, so past this the requests wait in the Requests list for a teacher
 * instead of sending emails that would not arrive.
 */
const AUTO_APPROVE_PER_DAY = 40;

/** On unless AUTO_APPROVE_ACCOUNT_REQUESTS is set to "off" on the server. */
export function autoApproveEnabled(): boolean {
  return (process.env.AUTO_APPROVE_ACCOUNT_REQUESTS ?? "").trim().toLowerCase() !== "off";
}

/**
 * Approves the waiting request for this email straight away, with the
 * default subjects for its grade, the parent it names and the centre it
 * chose: the same as a teacher pressing "Approve and email link". Leaves the
 * request waiting (and says why) when its grade has no defaults, the day's
 * auto approvals are used up, or the approval fails for any reason.
 */
export async function autoApproveRequest(
  email: string,
  portalOrigin: string
): Promise<{ studentId: string; unsent: Unsent[] } | { skipped: string }> {
  if (!autoApproveEnabled()) return { skipped: "auto approval is off" };
  const request = await prisma.accountRequest.findUnique({ where: { email: email.trim().toLowerCase() } });
  if (!request) return { skipped: "no waiting request" };
  const subjects = request.grade ? AUTO_APPROVE_SUBJECTS[request.grade] : undefined;
  if (!subjects) return { skipped: `no default subjects for ${request.grade ?? "no grade"}` };

  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const recent = await prisma.activityLog.count({ where: { action: "account-request.auto-approve", createdAt: { gte: since } } });
  if (recent >= AUTO_APPROVE_PER_DAY) return { skipped: "daily auto approval limit reached" };

  const result = await approveAccountRequest(
    request.id,
    {
      name: request.name,
      grade: request.grade,
      subjects,
      centreId: request.centreId,
      parentName: "",
      parentEmail: request.parentEmail ?? "",
    },
    portalOrigin
  );
  if ("error" in result) return { skipped: result.error };
  return result;
}

export async function rejectAccountRequest(requestId: string): Promise<void> {
  await prisma.accountRequest.deleteMany({ where: { id: requestId } });
}
