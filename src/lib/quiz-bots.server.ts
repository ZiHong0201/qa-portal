import { prisma } from "@/lib/prisma";
import { dayKey } from "@/lib/check-in";
import {
  BOT_BATCH_SIZE,
  type BotAnsweredView,
  type BotDayState,
  type BotQuestionView,
  type QuizBot,
} from "@/lib/quiz-bots";
import { chapterOptions, type ChapterOption } from "@/lib/syllabus";

// The quiz bots ask questions from the bank (BotBankQuestion): questions
// written ahead of time, each modelled on a real exam-paper question in the
// portal and reusing its diagram. Nothing here calls Claude, so a bot costs
// no API credit while students use it.

type Row = {
  id: string;
  topic: string | null;
  body: string;
  diagramSvg: string | null;
  diagramUrl: string | null;
  choices: string;
  correctIndex: number;
  explanation: string;
  chosenIndex: number | null;
  correct: boolean | null;
  pointsAwarded: number;
};

function jsonList(text: string): string[] {
  try {
    const parsed: unknown = JSON.parse(text);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export function questionView(row: Row): BotQuestionView {
  return {
    id: row.id,
    topic: row.topic,
    body: row.body,
    diagramSvg: row.diagramSvg,
    diagramUrl: row.diagramUrl,
    choices: jsonList(row.choices),
  };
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
  chapter: ChapterOption | null
): Promise<BotDayState> {
  const day = dayKey();
  const [rows, writtenToday, marksToday] = await Promise.all([
    prisma.botQuestion.findMany({
      where: { studentId, bot: bot.slug, day, chapter: chapter?.key ?? null },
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
// Handing out bank questions
// ---------------------------------------------------------------------------

function shuffled<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Mixes the options so the right one is not always in the same place. */
function shuffleChoices(choices: string[], correctIndex: number) {
  const order = shuffled(choices.map((_, i) => i));
  return { choices: order.map((i) => choices[i]), correctIndex: order.indexOf(correctIndex) };
}

/** Takes up to n from the pool, a chapter at a time in turn, so a mixed quiz is mixed. */
function spreadAcrossChapters<T extends { chapter: string }>(pool: T[], n: number): T[] {
  const byChapter = new Map<string, T[]>();
  for (const q of pool) byChapter.set(q.chapter, [...(byChapter.get(q.chapter) ?? []), q]);
  const queues = shuffled([...byChapter.values()]);
  const picked: T[] = [];
  while (picked.length < n && queues.some((q) => q.length)) {
    for (const q of queues) {
      const next = q.shift();
      if (next && picked.length < n) picked.push(next);
    }
  }
  return picked;
}

/** The chapters with bank questions for this bot, as chapterKey()s. */
export async function bankChapters(bot: QuizBot): Promise<string[]> {
  const rows = await prisma.botBankQuestion.groupBy({
    by: ["chapter"],
    where: { bot: bot.slug, active: true },
  });
  return rows.map((r) => r.chapter);
}

/**
 * Hands a student the next batch from the bank for this chapter (null: every
 * chapter their form may revise), stored as their BotQuestion rows.
 * Questions they have never had come first, in random order. Once they have
 * had them all it goes round again, longest-ago first, but never repeats one
 * already asked today. Returns how many were handed out.
 */
export async function serveBankQuestions(
  studentId: string,
  bot: QuizBot,
  chapter: ChapterOption | null,
  grade: string
): Promise<number> {
  const keys = chapter ? [chapter.key] : chapterOptions(bot.subject, grade).map((c) => c.key);
  const [bank, served] = await Promise.all([
    prisma.botBankQuestion.findMany({
      where: { bot: bot.slug, chapter: { in: keys }, active: true },
      select: { id: true, chapter: true },
    }),
    prisma.botQuestion.findMany({
      where: { studentId, bot: bot.slug, bankId: { not: null } },
      select: { bankId: true, day: true, createdAt: true },
    }),
  ]);
  if (bank.length === 0) return 0;

  const last = new Map<string, { at: number; day: string }>();
  for (const s of served) {
    const at = s.createdAt.getTime();
    const prev = last.get(s.bankId!);
    if (!prev || at > prev.at) last.set(s.bankId!, { at, day: s.day });
  }
  const today = dayKey();
  const fresh = bank.filter((b) => !last.has(b.id));
  const pool = fresh.length
    ? shuffled(fresh)
    : bank
        .filter((b) => last.get(b.id)!.day !== today)
        .sort((a, b) => last.get(a.id)!.at - last.get(b.id)!.at);
  const picked = chapter ? pool.slice(0, BOT_BATCH_SIZE) : spreadAcrossChapters(pool, BOT_BATCH_SIZE);
  if (picked.length === 0) return 0;

  const rows = await prisma.botBankQuestion.findMany({ where: { id: { in: picked.map((p) => p.id) } } });
  const byId = new Map(rows.map((r) => [r.id, r]));
  const data = picked.flatMap(({ id }) => {
    const row = byId.get(id);
    if (!row) return [];
    const mixed = shuffleChoices(jsonList(row.choices), row.correctIndex);
    return [
      {
        studentId,
        bot: bot.slug,
        day: today,
        chapter: chapter?.key ?? null,
        topic: row.topic,
        body: row.body,
        choices: JSON.stringify(mixed.choices),
        correctIndex: mixed.correctIndex,
        explanation: row.explanation,
        diagramUrl: row.diagramUrl,
        bankId: row.id,
      },
    ];
  });
  // createMany keeps the order, so the chat asks them as picked.
  await prisma.botQuestion.createMany({ data });
  return data.length;
}
