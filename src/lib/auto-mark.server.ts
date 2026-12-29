import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import type { Session } from "next-auth";
import { Prisma } from "@/generated/prisma/client";
import { mentionsAiTell } from "@/lib/ai-notice";
import { logActivity } from "@/lib/activity.server";
import { getAnthropicClient } from "@/lib/anthropic";
import { AUTO_MARK_BATCH, type AutoNote, LOOKS, MARKING_RULES, type Outcome, settle, type Verdict } from "@/lib/auto-mark";
import { markLabel, saveFirstMark } from "@/lib/marking.server";
import { prisma } from "@/lib/prisma";

const MODEL = "claude-opus-5-6";
/** US dollars per million tokens, to show what a run used. */
const PRICE = { input: 4, output: 20, cacheWrite: 5, cacheRead: 0.2 };

/** An answer taken this long ago with nothing to show for it was cut short, and can be taken again. */
const CUT_SHORT_MS = 10 * 60_000;
/** Earlier marks for the same question shown to Claude, so it marks the way the teacher does. */
const EXAMPLES = 6;

const VerdictSchema = z.object({
  marks: z.number().int(),
  sure: z.boolean(),
  doubt: z.string(),
  comment: z.string(),
  misspelled: z.array(z.object({ wrote: z.string(), correct: z.string() })),
});

/** Waiting answers Claude has not looked at yet. */
export function notYetChecked(now = new Date()): Prisma.SubmissionWhereInput {
  return {
    status: "PENDING",
    question: { type: "FREE_RESPONSE" },
    // A mark the teacher undid is half done: theirs to finish.
    undoneMark: null,
    OR: [
      { autoCheckedAt: null },
      { autoNote: null, autoCheckedAt: { lt: new Date(now.getTime() - CUT_SHORT_MS) } },
    ],
  };
}

const toMark = {
  id: true,
  studentId: true,
  questionId: true,
  answerText: true,
  autoCheckedAt: true,
  student: { select: { name: true, grade: true } },
  question: {
    select: {
      body: true,
      partLabel: true,
      points: true,
      explanation: true,
      diagramUrl: true,
      stem: { select: { body: true, diagramUrl: true } },
      questionSet: { select: { title: true, subject: true } },
    },
  },
  _count: { select: { photos: true } },
} satisfies Prisma.SubmissionSelect;
type ToMark = Prisma.SubmissionGetPayload<{ select: typeof toMark }>;

export type BatchResult = {
  marked: number;
  left: number;
  /** Answers still to be looked at. */
  remaining: number;
  /** US dollars, from the tokens used. */
  cost: number;
  /** Why it stopped early, for the teacher. */
  error?: string;
};

/** Takes the next few waiting answers in `where`, oldest first, and marks the sure ones. */
export async function autoMarkBatch(session: Session, where: Prisma.SubmissionWhereInput): Promise<BatchResult> {
  const waiting = await prisma.submission.findMany({
    where: { AND: [where, notYetChecked()] },
    orderBy: { createdAt: "asc" },
    take: AUTO_MARK_BATCH,
    select: toMark,
  });

  const spent = { usd: 0 };
  const results = await Promise.all(waiting.map((s) => markOne(session, s, spent)));
  const failed = results.find((r): r is { error: string } => typeof r === "object");
  return {
    marked: results.filter((r) => r === "marked").length,
    left: results.filter((r) => r === "left").length,
    remaining: await prisma.submission.count({ where: { AND: [where, notYetChecked()] } }),
    cost: spent.usd,
    error: failed?.error,
  };
}

async function markOne(session: Session, s: ToMark, spent: { usd: number }): Promise<"marked" | "left" | "taken" | { error: string }> {
  // Taken by one run only, so two tabs never pay for the same answer.
  const { count } = await prisma.submission.updateMany({
    where: { id: s.id, status: "PENDING", autoCheckedAt: s.autoCheckedAt },
    data: { autoCheckedAt: new Date() },
  });
  if (count === 0) return "taken";

  let outcome: Outcome;
  try {
    outcome = leaveUnread(s) ?? (await check(s, spent));
  } catch (error) {
    // Not looked at after all: the next press takes it again.
    await prisma.submission.updateMany({ where: { id: s.id }, data: { autoCheckedAt: null } });
    return { error: explain(error) };
  }

  if (!outcome.sure) {
    const note: AutoNote = { why: outcome.why, points: outcome.points, comment: outcome.comment };
    await prisma.submission.updateMany({ where: { id: s.id, status: "PENDING" }, data: { autoNote: JSON.stringify(note) } });
    return "left";
  }

  const decision = outcome.points > 0 ? "APPROVED" : "REJECTED";
  const saved = await saveFirstMark(s, { decision, points: outcome.points, comment: outcome.comment }, session.user.id, true);
  if (!saved) return "taken";
  await logActivity(
    session,
    "grading.claude",
    `Claude marked ${s.student.name}'s answer in "${s.question.questionSet.title}": ${markLabel(decision, outcome.points, s.question.points)}`,
    s.studentId
  );
  return "marked";
}

/** Answers that go to the teacher without asking Claude, which costs nothing. */
function leaveUnread(s: ToMark): Outcome | null {
  if (s._count.photos > 0) return { sure: false, why: "It has photos of working, which only you mark." };
  if (!s.answerText?.trim()) return { sure: false, why: "There is no typed answer." };
  if (!s.question.explanation?.trim()) return { sure: false, why: "This question has no marking scheme." };
  if (mentionsAiTell(s.answerText)) return { sure: false, why: "It mentions a beaver, so an AI may have written it." };
  return null;
}

async function check(s: ToMark, spent: { usd: number }): Promise<Outcome> {
  const answer = s.answerText!.trim();
  const earlier = await prisma.submission.findMany({
    where: {
      questionId: s.questionId,
      status: { in: ["APPROVED", "REJECTED"] },
      autoMarked: false,
      reviewedAt: { not: null },
      answerText: { not: null },
    },
    orderBy: { reviewedAt: "desc" },
    take: EXAMPLES,
    select: { answerText: true, pointsAwarded: true, teacherComment: true },
  });
  // The student's name never goes with it.
  const paper = JSON.stringify(
    {
      subject: s.question.questionSet.subject,
      form: s.student.grade ?? undefined,
      introduction: s.question.stem?.body || undefined,
      part: s.question.partLabel ?? undefined,
      question: s.question.body,
      hasDiagramNotShown: Boolean(s.question.diagramUrl || s.question.stem?.diagramUrl),
      mostMarks: s.question.points,
      markingScheme: s.question.explanation,
      teachersEarlierMarks: earlier.map((e) => ({
        answer: e.answerText,
        marks: e.pointsAwarded,
        comment: e.teacherComment ?? undefined,
      })),
      studentsAnswer: answer,
    },
    null,
    1
  );
  const both = await Promise.all([ask(paper, LOOKS.earned, spent), ask(paper, LOOKS.missing, spent)]);
  const [a, b] = both;
  if (!a || !b) return { sure: false, why: "Claude could not mark this one." };
  return settle(a, b, answer, s.question.points);
}

/** One check. Null when Claude gave no usable verdict on this answer. */
async function ask(paper: string, look: string, spent: { usd: number }): Promise<Verdict | null> {
  const message = await getAnthropicClient().messages.create({
    model: MODEL,
    max_tokens: 8000,
    system: [{ type: "text", text: MARKING_RULES, cache_control: { type: "ephemeral" } }],
    messages: [{ role: "user", content: `${paper}\n\nMark studentsAnswer. ${look}` }],
    output_config: { effort: "medium", format: zodOutputFormat(VerdictSchema) },
  });
  const u = message.usage;
  spent.usd +=
    (u.input_tokens * PRICE.input +
      u.output_tokens * PRICE.output +
      (u.cache_creation_input_tokens ?? 0) * PRICE.cacheWrite +
      (u.cache_read_input_tokens ?? 0) * PRICE.cacheRead) /
    1_000_000;
  // Refused, cut off, or never fitted the form: the teacher marks it.
  if (message.stop_reason !== "end_turn") return null;
  const text = message.content.find((b) => b.type === "text")?.text ?? "";
  try {
    return VerdictSchema.parse(JSON.parse(text));
  } catch {
    return null;
  }
}

/** What went wrong with the service, in words for the teacher. */
function explain(error: unknown): string {
  console.error("Marking with Claude failed", error);
  if (!process.env.ANTHROPIC_API_KEY) return "Claude is not connected yet. The portal needs an Anthropic API key first.";
  if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) {
    return "Anthropic did not accept the portal's API key.";
  }
  if (error instanceof Anthropic.RateLimitError) return "Claude is busy with too many requests. Try again in a minute.";
  if (error instanceof Anthropic.APIError && /credit balance/i.test(error.message)) {
    return "The API credits have run out.";
  }
  return "Claude could not be reached. Try again in a minute.";
}
