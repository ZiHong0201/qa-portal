// Pure quiz-bot rules: which bots exist, the limits, and the shapes the chat
// passes around. No Prisma, so client components can import it. Queries and
// the question bank live in quiz-bots.server.ts.

export type QuizBot = {
  slug: string;
  name: string;
  /** Matches Subject master data: a student sees the bot if they take this subject. */
  subject: string;
  emoji: string;
  /** The grades it is for; left out, every grade that takes the subject. */
  forms?: readonly string[];
};

// One bot per subject. Add a row here (and its subject in master data, and
// its chapters in syllabus.ts) to open another.
export const QUIZ_BOTS = [
  { slug: "science", name: "ScienceBot", subject: "Science", emoji: "🔬" },
  { slug: "physics", name: "PhyBot", subject: "Physics", emoji: "⚛️" },
  { slug: "chemistry", name: "ChemBot", subject: "Chemistry", emoji: "🧪", forms: ["Form 4", "Form 5"] },
  { slug: "biology", name: "BioBot", subject: "Biology", emoji: "🧬", forms: ["Form 4", "Form 5"] },
] as const satisfies readonly QuizBot[];

export type QuizBotSlug = (typeof QUIZ_BOTS)[number]["slug"];

export function quizBotBySlug(slug: string): QuizBot | null {
  return QUIZ_BOTS.find((b) => b.slug === slug) ?? null;
}

/** Whether a student in this grade may use the bot (their subjects aside). */
export function botOpenToGrade(bot: QuizBot, grade: string | null | undefined): boolean {
  return !bot.forms || (!!grade && bot.forms.includes(grade));
}

/** The bots a student with these subjects, in this grade, may use. */
export function quizBotsFor(subjects: string[], grade: string | null | undefined): QuizBot[] {
  return QUIZ_BOTS.filter((b) => subjects.includes(b.subject) && botOpenToGrade(b, grade));
}

// A correct answer is worth 1 mark - a tenth of a question in a set - and
// marks stop for the day at the cap, across all bots together. Practice
// carries on past it, unmarked: the cap is what keeps chatting all day from
// being a better deal than doing the sets.
export const BOT_MARKS_PER_CORRECT = 1;
export const BOT_DAILY_MARK_CAP = 20;

// Questions a bot hands one student per day. Once reached, the bot says
// goodbye until tomorrow.
export const BOT_DAILY_QUESTION_LIMIT = 60;

// Questions handed out from the bank at a time.
export const BOT_BATCH_SIZE = 5;

/** A question as the browser sees it: never the answer before it is given. */
export type BotQuestionView = {
  id: string;
  topic: string | null;
  body: string;
  /** A drawing Claude wrote as SVG markup, on older questions; shown as an image. */
  diagramSvg: string | null;
  /** The real exam-paper diagram the question uses. */
  diagramUrl: string | null;
  choices: string[];
};

/** A question already answered, with how it went. */
export type BotAnsweredView = BotQuestionView & {
  chosenIndex: number;
  correctIndex: number;
  correct: boolean;
  explanation: string;
  pointsAwarded: number;
};

export type BotDayState = {
  /** Marks from every bot today, against BOT_DAILY_MARK_CAP. */
  marksToday: number;
  /** Questions this bot has handed out today, against BOT_DAILY_QUESTION_LIMIT. */
  writtenToday: number;
  /** Answered today on this bot, oldest first - the chat so far. */
  answered: BotAnsweredView[];
  /** The question waiting for an answer, if there is one. */
  pending: BotQuestionView | null;
};
