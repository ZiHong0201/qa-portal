import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { prisma } from "@/lib/prisma";
import { getAnthropicClient } from "@/lib/anthropic";
import { dayKey } from "@/lib/check-in";
import {
  BOT_BATCH_SIZE,
  type BotAnsweredView,
  type BotDayState,
  type BotQuestionView,
  type QuizBot,
  type BotLanguage,
} from "@/lib/quiz-bots";
import { chapterOptions, type ChapterOption } from "@/lib/syllabus";

// The model that writes the questions. Routine multiple choice needs little
// thinking, so effort is low; if the bill matters more than polish, a
// cheaper model can go here.
const QUIZ_MODEL = "claude-opus-5-5";

type Row = {
  id: string;
  topic: string | null;
  body: string;
  diagramSvg: string | null;
  choices: string;
  correctIndex: number;
  explanation: string;
  chosenIndex: number | null;
  correct: boolean | null;
  pointsAwarded: number;
};

function choicesOf(row: Row): string[] {
  try {
    const parsed: unknown = JSON.parse(row.choices);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export function questionView(row: Row): BotQuestionView {
  return { id: row.id, topic: row.topic, body: row.body, diagramSvg: row.diagramSvg, choices: choicesOf(row) };
}

function answeredView(row: Row): BotAnsweredView {
  return {
    ...questionView(row),
    chosenIndex: row.chosenIndex ?? -1,
    correctIndex: row.correctIndex,
    correct: !!row.correct,
    explanation: row.explanation,
    pointsAwarded: row.pointsAwarded,
  };
}

/** Bot marks a student has earned today, across every bot. */
export async function botMarksToday(studentId: string, day: string = dayKey()): Promise<number> {
  const agg = await prisma.botQuestion.aggregate({
    where: { studentId, day },
    _sum: { pointsAwarded: true },
  });
  return agg._sum.pointsAwarded ?? 0;
}

/**
 * Everything the chat page needs for one student, one bot and one chapter
 * (null: the mixed quiz), today. The daily question limit counts every
 * chapter together, so switching chapters is not a way round it.
 */
export async function getBotDayState(
  studentId: string,
  bot: QuizBot,
  chapter: ChapterOption | null,
  language: BotLanguage
): Promise<BotDayState> {
  const day = dayKey();
  const [rows, writtenToday, marksToday] = await Promise.all([
    prisma.botQuestion.findMany({
      where: { studentId, bot: bot.slug, day, chapter: chapter?.key ?? null, language },
      // A batch shares one createdAt; cuids rise within it, so id breaks the tie.
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    }),
    prisma.botQuestion.count({ where: { studentId, bot: bot.slug, day } }),
    botMarksToday(studentId, day),
  ]);
  const answered = rows.filter((r) => r.chosenIndex !== null);
  const pending = rows.find((r) => r.chosenIndex === null) ?? null;
  return {
    marksToday,
    writtenToday,
    answered: answered.map(answeredView),
    pending: pending ? questionView(pending) : null,
  };
}

// ---------------------------------------------------------------------------
// Writing questions
// ---------------------------------------------------------------------------

const BatchSchema = z.object({
  questions: z.array(
    z.object({
      topic: z.string(),
      question: z.string(),
      choices: z.array(z.string()),
      correctIndex: z.number().int(),
      explanation: z.string(),
      // A drawing the question needs, as one self-contained <svg>; null when
      // words are enough.
      diagramSvg: z.string().nullable(),
    })
  ),
});

const LANGUAGE_RULE: Record<string, string> = {
  ms: "Write everything in Bahasa Melayu, using the scientific terms of the KSSM Bahasa Melayu textbooks.",
  en: "Write everything in English, using the terms of the KSSM English (DLP) textbooks.",
  both:
    "Write in English, the way the KSSM English (DLP) textbooks do, and put the Bahasa Melayu term in brackets after each key scientific term the first time it appears, e.g. \"velocity (halaju)\".",
};

/** Mixes the options so the right one is not always where the model put it. */
function shuffleChoices(choices: string[], correctIndex: number) {
  const order = choices.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return { choices: order.map((i) => choices[i]), correctIndex: order.indexOf(correctIndex) };
}

export class QuizBotUnavailableError extends Error {}

// Long enough for a labelled graph or circuit, short enough to keep a batch
// of five well inside the token limit.
const MAX_DIAGRAM_LENGTH = 30_000;

/**
 * Keeps a diagram only if it is one SVG document of sensible size.
 * It is shown through an <img>, which never runs scripts or loads anything,
 * so this is a sanity check on what Claude sent rather than the safety net.
 *
 * The <svg> element is cut out of whatever surrounds it - an XML prologue, a
 * doctype, a code fence, a stray sentence. Requiring the string to start and
 * end with the element itself threw away good drawings over that wrapping,
 * and left their questions asking about a picture the student never saw.
 */
export function cleanDiagram(svg: string | null): string | null {
  if (!svg) return null;
  const start = svg.search(/<svg[\s>]/i);
  const end = svg.toLowerCase().lastIndexOf("</svg>");
  if (start < 0 || end < start) return null;
  const s = svg.slice(start, end + "</svg>".length);
  if (s.length > MAX_DIAGRAM_LENGTH) return null;
  // An <img> shows an SVG only if it declares its namespace.
  return /^<svg[^>]*\sxmlns=/i.test(s) ? s : s.replace(/^<svg/i, '<svg xmlns="http://www.w3.org/2000/svg"');
}

// Wording that points at a drawing: "the graph shows", "the circuit below",
// "using the diagram", "Rajah di bawah", "graf menunjukkan". Plain mentions
// such as "a student plots a graph" are fine without a picture.
const PICTURE_NOUN = String.raw`(?:graph|diagram|figure|circuit|drawing|picture|set-?up|apparatus|rajah|graf|litar|gambar)`;
const POINTS_AT_PICTURE = new RegExp(
  [
    String.raw`\b${PICTURE_NOUN}\s+(?:shows|shown|below|above|beside|menunjukkan|di\s+bawah|di\s+atas)\b`,
    String.raw`\b(?:the|this|using\s+the|from\s+the|in\s+the|on\s+the)\s+(?:[\w-]+\s+){0,3}${PICTURE_NOUN}\b(?!\s+of\b)`,
    String.raw`\b(?:shown|ditunjukkan)\s+(?:below|above|in|di|dalam)\b`,
    String.raw`\b(?:berdasarkan|daripada|dalam|pada)\s+(?:${PICTURE_NOUN})\b`,
  ].join("|"),
  "i"
);

/** Whether a question only makes sense with its drawing in front of you. */
export function needsPicture(question: string): boolean {
  return POINTS_AT_PICTURE.test(question);
}

/**
 * Asks Claude for a batch of questions for this student and stores them.
 * With a chapter, every question is on it. Without one (the mixed quiz),
 * questions range over every chapter the student's form may revise. Not the
 * released question sets: those follow one teacher's pace, and a student's
 * own class may be ahead or behind it. Recent questions are sent along so it
 * does not repeat itself.
 */
export async function writeBotQuestions(
  studentId: string,
  bot: QuizBot,
  chapter: ChapterOption | null,
  language: BotLanguage
): Promise<number> {
  const student = await prisma.user.findUnique({
    where: { id: studentId },
    select: { grade: true, questionLanguage: true },
  });
  if (!student?.grade) throw new QuizBotUnavailableError("no grade");

  const recent = await prisma.botQuestion.findMany({
    where: { studentId, bot: bot.slug, ...(chapter ? { chapter: chapter.key } : {}) },
    orderBy: { createdAt: "desc" },
    select: { body: true },
    take: 20,
  });

  const line = (c: ChapterOption) =>
    `- ${c.form} ${bot.subject}, Chapter ${c.number}: ${c.en} (Bab ${c.number}: ${c.ms})`;
  const allChapters = chapterOptions(bot.subject, student.grade);
  const topics = chapter
    ? line(chapter)
    : allChapters.length
      ? allChapters.map(line).join("\n")
      : `- Any topic in the KSSM ${bot.subject} syllabus for ${student.grade}`;
  // A Form 3 student revising a Form 1 chapter gets Form 1 questions.
  const level = chapter?.form ?? student.grade;
  const languageRule = LANGUAGE_RULE[language];

  const system = `You are ${bot.name}, a friendly quiz bot on a Malaysian tuition centre's revision portal. You write quick multiple-choice practice questions for ${level} ${bot.subject} students following the KSSM syllabus (SPM-style where it fits).

Each question:
- tests one idea from the topics given, at the level of a school exercise, answerable in under a minute without a calculator unless the arithmetic is trivial;
- has exactly 4 options, one clearly correct, with plausible wrong options drawn from real student misconceptions;
- has a short explanation (one or two sentences) of why the right answer is right, written to a student who just got it wrong;
- makes sense on its own when "diagramSvg" is null: never refer to "the graph", "the diagram", "the circuit below" or anything shown unless you drew it in "diagramSvg".

Diagrams: when a question is about something a student would normally see drawn - a graph, a circuit, a ray diagram, a wave, forces on an object, apparatus, a structural formula, an energy profile diagram, a cell, an organ, a food web, a set-up for an experiment - draw it in "diagramSvg" instead of describing it in words, and ask about the drawing. Many questions should have one; set it to null only when words alone are natural. Each diagram must be one self-contained SVG: an <svg> element with xmlns="http://www.w3.org/2000/svg" and a viewBox about 400 wide by 240 to 300 high, a white background rectangle, black or dark lines (stroke-width 2), and font-size 14 or more for labels so it reads on a phone. Use only basic shapes, paths, lines, polylines, text and markers - no scripts, images, links, fonts or external resources. Graphs need labelled axes with units and readable scale marks. Label parts P, Q, R, X, Y and so on when the question asks about them, but never put the option letters A to D in the drawing (the options are shuffled), and never label the answer itself. The options stay as text.

Keep wording short and plain; students read it on a phone. ${languageRule}`;

  const user = `${chapter ? "The chapter the student chose to revise" : "Chapters to choose from"}:
${topics}

Questions this student has already had (do not repeat them):
${recent.map((r) => `- ${r.body}`).join("\n") || "- none yet"}

${
    chapter
      ? `Write ${BOT_BATCH_SIZE} new questions, all on this chapter, each on a different subtopic or idea within it where possible. In "topic", name the subtopic.`
      : `Write ${BOT_BATCH_SIZE} new questions, each from a different chapter in the list, picked at random across it. Pitch each question at the form its chapter belongs to. In "topic", give the form and chapter, e.g. "Form 4 Chapter 5: Waves".`
  }`;

  let response: Anthropic.Beta.BetaMessage;
  try {
    // Streamed: five questions with drawings can be long, and a long
    // non-streamed request risks the HTTP timeout.
    response = await getAnthropicClient()
      .beta.messages.stream({
        model: QUIZ_MODEL,
        max_tokens: 64000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        output_config: { effort: "low", format: zodOutputFormat(BatchSchema) },
        system,
        messages: [{ role: "user", content: user }],
      })
      .finalMessage();
  } catch (err) {
    console.error("Quiz bot request failed", err);
    throw new QuizBotUnavailableError("request failed");
  }

  if (response.stop_reason === "refusal" || response.stop_reason === "max_tokens") {
    console.error("Quiz bot stopped early:", response.stop_reason);
    throw new QuizBotUnavailableError(response.stop_reason);
  }
  const text = response.content
    .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
    .map((b) => b.text)
    .join("");
  let batch: z.infer<typeof BatchSchema>;
  try {
    batch = BatchSchema.parse(JSON.parse(text));
  } catch (err) {
    console.error("Quiz bot returned unusable JSON", err);
    throw new QuizBotUnavailableError("bad output");
  }

  const day = dayKey();
  const rows = batch.questions
    .filter(
      (q) =>
        q.question.trim() &&
        q.choices.length === 4 &&
        q.choices.every((c) => c.trim()) &&
        new Set(q.choices.map((c) => c.trim())).size === 4 &&
        q.correctIndex >= 0 &&
        q.correctIndex < 4
    )
    // A question about a drawing that did not come through cannot be
    // answered: drop it rather than ask about a picture that is not there.
    .map((q) => ({ ...q, diagramSvg: cleanDiagram(q.diagramSvg) }))
    .filter((q) => q.diagramSvg || !needsPicture(q.question))
    .slice(0, BOT_BATCH_SIZE)
    .map((q) => {
      const mixed = shuffleChoices(
        q.choices.map((c) => c.trim()),
        q.correctIndex
      );
      return {
        studentId,
        bot: bot.slug,
        day,
        chapter: chapter?.key ?? null,
        language,
        topic: q.topic.trim().slice(0, 200) || null,
        body: q.question.trim(),
        choices: JSON.stringify(mixed.choices),
        correctIndex: mixed.correctIndex,
        explanation: q.explanation.trim(),
        diagramSvg: q.diagramSvg,
      };
    });
  if (rows.length === 0) throw new QuizBotUnavailableError("no usable questions");

  // createMany keeps the order, so the chat asks them as written.
  await prisma.botQuestion.createMany({ data: rows });
  return rows.length;
}
