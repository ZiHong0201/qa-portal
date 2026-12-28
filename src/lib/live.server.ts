import { createHash, randomBytes, randomUUID } from "crypto";
import type { Row } from "@libsql/client";
import { prisma } from "@/lib/prisma";
import { isUniqueViolation, isoNow, liveDb } from "@/lib/live-db";
import {
  ANSWER_GRACE_MS,
  LIVE_RETENTION_DAYS,
  MAX_PLAYERS,
  NAME_MAX_LENGTH,
  cleanName,
  nameKeyOf,
  phaseOf,
  pointsFor,
  withRanks,
  type LiveMissed,
  type LiveStanding,
  type LiveState,
} from "@/lib/live";
import type { UiLang } from "@/lib/i18n";
import { suspendedError } from "@/lib/suspension";
import { liveText } from "@/lib/text/live";

/**
 * The live quiz's server side: building the shared state every phone polls,
 * and the two things a player can do - join, and answer.
 *
 * Raw SQL through liveDb() rather than Prisma, for the reason given there:
 * these three paths carry a hundred phones at once, and Prisma's adapter
 * would run their queries one at a time. Each path is written to need as few
 * round trips as possible, using batches - several statements, one request.
 *
 * A phone is identified by a random token handed out at join and kept in the
 * browser; only its hash is stored, so the table holding it cannot be used to
 * answer as someone else. That is the same for a guest and for a student who
 * joined logged in: the account is checked once, at join, and what it adds is
 * where the result is saved (saveLiveResults). Which players have an account
 * is never part of the state phones poll, which is public.
 */

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

type QuizRow = {
  id: string;
  code: string;
  title: string;
  questionIds: string[];
  secondsPerQuestion: number;
  status: string;
  currentIndex: number;
  startsAt: Date | null;
  endsAt: Date | null;
  finishedAt: Date | null;
};

// The most recent game with this code - codes are reused once a game is old.
const QUIZ_BY_CODE = `SELECT id, code, title, questionIds, secondsPerQuestion, status, currentIndex, startsAt, endsAt, finishedAt
  FROM LiveQuiz WHERE code = ? ORDER BY createdAt DESC LIMIT 1`;

function toQuiz(row: Row | undefined): QuizRow | null {
  if (!row) return null;
  return {
    id: String(row.id),
    code: String(row.code),
    title: String(row.title),
    questionIds: JSON.parse(String(row.questionIds)) as string[],
    secondsPerQuestion: Number(row.secondsPerQuestion),
    status: String(row.status),
    currentIndex: Number(row.currentIndex),
    startsAt: row.startsAt ? new Date(String(row.startsAt)) : null,
    endsAt: row.endsAt ? new Date(String(row.endsAt)) : null,
    finishedAt: row.finishedAt ? new Date(String(row.finishedAt)) : null,
  };
}

/* ------------------------------- state ------------------------------- */

// One built state per game per server process per STATE_TTL_MS. A hundred
// polls arriving in the same second share a single trip to the database,
// whether or not the CDN in front has caught them first.
const STATE_TTL_MS = 800;
const stateCache = new Map<string, { at: number; value: Promise<LiveState | null> }>();

export function getLiveState(code: string, fresh = false): Promise<LiveState | null> {
  const now = Date.now();
  const hit = stateCache.get(code);
  if (!fresh && hit && now - hit.at < STATE_TTL_MS) return hit.value;

  const value = buildLiveState(code).catch((e) => {
    // A failed build must not be served to everyone for the next 800ms.
    stateCache.delete(code);
    throw e;
  });
  stateCache.set(code, { at: now, value });
  // Keep the map from growing with every code ever polled in this process.
  if (stateCache.size > 200) {
    for (const [k, v] of stateCache) if (now - v.at > 60_000) stateCache.delete(k);
  }
  return value;
}

async function buildLiveState(code: string): Promise<LiveState | null> {
  const db = liveDb();
  const quiz = toQuiz((await db.execute({ sql: QUIZ_BY_CODE, args: [code] })).rows[0]);
  if (!quiz) return null;

  const now = Date.now();
  const phase = phaseOf(quiz, now);
  const index = quiz.currentIndex;
  const questionId = index >= 0 ? (quiz.questionIds[index] ?? null) : null;
  const asking = (phase === "QUESTION" || phase === "REVEAL") && !!questionId;
  const listing = phase === "LOBBY" || phase === "REVEAL" || phase === "FINISHED";

  // Answers from a player the host has since removed do not count towards
  // anything the room sees.
  const answersHere = `FROM LiveAnswer a JOIN LiveParticipant p ON p.id = a.participantId
    WHERE a.quizId = ? AND a.questionIndex = ? AND p.removed = 0`;

  // Everything else in a single request, whatever the phase needs.
  const statements: { key: string; sql: string; args: (string | number)[] }[] = [
    listing
      ? {
          key: "people",
          sql: `SELECT id, name, score FROM LiveParticipant WHERE quizId = ? AND removed = 0
                ORDER BY ${phase === "LOBBY" ? "joinedAt" : "score DESC, joinedAt"}`,
          args: [quiz.id],
        }
      : {
          key: "count",
          sql: `SELECT COUNT(*) AS n FROM LiveParticipant WHERE quizId = ? AND removed = 0`,
          args: [quiz.id],
        },
  ];
  if (asking) {
    statements.push(
      { key: "question", sql: `SELECT q.body AS body, q.diagramUrl AS diagramUrl, s.bilingual AS bilingual
              FROM Question q JOIN QuestionSet s ON s.id = q.questionSetId WHERE q.id = ?`,
        args: [questionId!],
      },
      {
        key: "choices",
        sql: `SELECT id, text, isCorrect FROM Choice WHERE questionId = ? ORDER BY "order"`,
        args: [questionId!],
      },
      { key: "answered", sql: `SELECT COUNT(*) AS n ${answersHere}`, args: [quiz.id, index] }
    );
  }
  if (phase === "REVEAL") {
    statements.push(
      {
        key: "split",
        sql: `SELECT a.choiceId AS choiceId, COUNT(*) AS n ${answersHere} GROUP BY a.choiceId`,
        args: [quiz.id, index],
      },
      // What each player scored on this question, so a phone can say "+856"
      // without remembering the previous total - which it would not, if it
      // had been refreshed or joined late.
      {
        key: "gains",
        sql: `SELECT a.participantId AS participantId, a.points AS points ${answersHere}`,
        args: [quiz.id, index],
      }
    );
  }

  const results = await db.batch(
    statements.map(({ sql, args }) => ({ sql, args })),
    "read"
  );
  const got = Object.fromEntries(statements.map((s, i) => [s.key, results[i].rows]));

  const people: LiveStanding[] | null = got.people
    ? got.people.map((r) => ({ id: String(r.id), name: String(r.name), score: Number(r.score) }))
    : null;
  const questionRow = got.question?.[0];
  const choices = (got.choices ?? []).map((r) => ({
    id: String(r.id),
    text: String(r.text),
    isCorrect: Number(r.isCorrect) === 1,
  }));
  const gainedBy = new Map((got.gains ?? []).map((r) => [String(r.participantId), Number(r.points)]));

  return {
    quizId: quiz.id,
    code: quiz.code,
    title: quiz.title,
    phase,
    index,
    total: quiz.questionIds.length,
    secondsPerQuestion: quiz.secondsPerQuestion,
    serverNow: now,
    startsAt: quiz.startsAt?.getTime() ?? null,
    endsAt: quiz.endsAt?.getTime() ?? null,
    players: people ? people.length : Number(got.count?.[0]?.n ?? 0),
    lobby: phase === "LOBBY" ? people : null,
    question: questionRow
      ? {
          body: String(questionRow.body),
          diagramUrl: questionRow.diagramUrl ? String(questionRow.diagramUrl) : null,
          bilingual: Number(questionRow.bilingual) === 1,
          // isCorrect never leaves the server before time is up.
          choices: choices.map(({ id, text }) => ({ id, text })),
        }
      : null,
    answered: Number(got.answered?.[0]?.n ?? 0),
    reveal:
      phase === "REVEAL" && questionRow
        ? {
            correctChoiceId: choices.find((c) => c.isCorrect)?.id ?? null,
            counts: Object.fromEntries((got.split ?? []).map((r) => [String(r.choiceId), Number(r.n)])),
          }
        : null,
    standings:
      phase === "REVEAL"
        ? (people ?? []).map((p) => ({ ...p, gained: gainedBy.get(p.id) ?? 0 }))
        : phase === "FINISHED"
          ? people
          : null,
  };
}

/* -------------------------------- join -------------------------------- */

export type JoinResult =
  | {
      ok: true;
      quizId: string;
      participantId: string;
      token: string;
      name: string;
      /** Answers already given, when a student carries on from another phone. */
      answers: Record<number, string>;
    }
  | { ok: false; status: number; error: string };

/**
 * Joins a game: as a guest, or - given `studentId`, which the caller must have
 * taken from the session - as that student.
 *
 * A student is one player per game. Joining again (another phone, a cleared
 * browser) carries on as the same player with the score so far, and the phone
 * they left stops being able to answer.
 *
 * Errors come back in the player's language; English unless told otherwise.
 */
export async function joinQuiz(
  code: string,
  rawName: unknown,
  lang: UiLang = "en",
  studentId: string | null = null
): Promise<JoinResult> {
  const t = liveText[lang];
  const nameTaken = t.errNameTaken;
  const name = typeof rawName === "string" ? cleanName(rawName) : "";
  if (!name) return { ok: false, status: 400, error: t.errTypeName };
  if (name.length > NAME_MAX_LENGTH) {
    return { ok: false, status: 400, error: t.errNameLength(NAME_MAX_LENGTH) };
  }
  const nameKey = nameKeyOf(name);

  const db = liveDb();
  // The game, how full it is, and whether the name is free - one request.
  const latest = `(SELECT id FROM LiveQuiz WHERE code = ? ORDER BY createdAt DESC LIMIT 1)`;
  const [quizRes, countRes, takenRes, mineRes, accountRes] = await db.batch(
    [
      { sql: QUIZ_BY_CODE, args: [code] },
      {
        sql: `SELECT COUNT(*) AS n FROM LiveParticipant WHERE removed = 0 AND quizId = ${latest}`,
        args: [code],
      },
      {
        sql: `SELECT 1 FROM LiveParticipant WHERE nameKey = ? AND quizId = ${latest}`,
        args: [nameKey, code],
      },
      // Nobody, for a guest: nothing equals NULL.
      {
        sql: `SELECT id, name, removed FROM LiveParticipant WHERE studentId = ? AND quizId = ${latest}`,
        args: [studentId, code],
      },
      { sql: `SELECT suspendedAt FROM User WHERE id = ?`, args: [studentId] },
    ],
    "read"
  );

  const quiz = toQuiz(quizRes.rows[0]);
  if (!quiz) return { ok: false, status: 404, error: t.errNoQuiz };
  // Joining late is allowed - the player starts from the next question -
  // because in a hall of a hundred someone always arrives after the start.
  if (quiz.status === "FINISHED") return { ok: false, status: 410, error: t.errFinished };

  if (accountRes.rows[0]?.suspendedAt) return { ok: false, status: 403, error: suspendedError(lang) };

  const mine = mineRes.rows[0];
  if (mine) {
    if (Number(mine.removed) === 1) return { ok: false, status: 403, error: t.errRemoved };
    const token = randomBytes(24).toString("base64url");
    const participantId = String(mine.id);
    const [, answersRes] = await db.batch(
      [
        { sql: `UPDATE LiveParticipant SET tokenHash = ? WHERE id = ?`, args: [hashToken(token), participantId] },
        { sql: `SELECT questionIndex, choiceId FROM LiveAnswer WHERE participantId = ?`, args: [participantId] },
      ],
      "write"
    );
    const answers = Object.fromEntries(
      answersRes.rows.map((r) => [Number(r.questionIndex), String(r.choiceId)])
    );
    return { ok: true, quizId: quiz.id, participantId, token, name: String(mine.name), answers };
  }

  // A removed name is refused with the same words as a taken one: telling
  // someone the host removed that exact name only invites a variation of it.
  if (takenRes.rows.length > 0) return { ok: false, status: 409, error: nameTaken };
  if (Number(countRes.rows[0]?.n ?? 0) >= MAX_PLAYERS) {
    return { ok: false, status: 409, error: t.errFull };
  }

  const token = randomBytes(24).toString("base64url");
  const participantId = randomUUID();
  try {
    await db.execute({
      sql: `INSERT INTO LiveParticipant (id, quizId, name, nameKey, studentId, tokenHash, score, removed, joinedAt)
            VALUES (?, ?, ?, ?, ?, ?, 0, 0, ?)`,
      args: [participantId, quiz.id, name, nameKey, studentId, hashToken(token), isoNow()],
    });
  } catch (e) {
    // Two people typing the same name in the same second: the unique index
    // decides, and the second is told the same thing as above.
    if (!isUniqueViolation(e)) throw e;
    // The same student on two phones in the same second: the first is in, so
    // this one carries on as that player.
    if (studentId && /studentId/.test((e as Error).message)) return joinQuiz(code, rawName, lang, studentId);
    return { ok: false, status: 409, error: nameTaken };
  }
  return { ok: true, quizId: quiz.id, participantId, token, name, answers: {} };
}

/* ------------------------------- answer ------------------------------- */

export type AnswerResult = { ok: true } | { ok: false; status: number; error: string };

/** Errors come back in the player's language; English unless told otherwise. */
export async function recordAnswer(
  code: string,
  body: { token?: unknown; index?: unknown; choiceId?: unknown },
  lang: UiLang = "en"
): Promise<AnswerResult> {
  // Taken first, before any database work, so the speed score reflects when
  // the answer arrived rather than how long the lookups below took.
  const receivedAt = Date.now();
  const t = liveText[lang];
  const closed = { ok: false, status: 409, error: t.errClosed } as const;

  const { token, index, choiceId } = body;
  if (typeof token !== "string" || typeof index !== "number" || typeof choiceId !== "string") {
    return { ok: false, status: 400, error: t.errBadRequest };
  }

  const db = liveDb();
  // The game, the player and the chosen option - one request.
  const [quizRes, playerRes, choiceRes] = await db.batch(
    [
      { sql: QUIZ_BY_CODE, args: [code] },
      { sql: `SELECT id, quizId, removed FROM LiveParticipant WHERE tokenHash = ?`, args: [hashToken(token)] },
      { sql: `SELECT questionId, isCorrect FROM Choice WHERE id = ?`, args: [choiceId] },
    ],
    "read"
  );

  const quiz = toQuiz(quizRes.rows[0]);
  const player = playerRes.rows[0];
  // A token nobody holds: this student has since joined on another phone. 401,
  // so the phone can say that rather than that the host removed them.
  if (quiz && !player) return { ok: false, status: 401, error: t.errElsewhere };
  if (!quiz || !player || String(player.quizId) !== quiz.id) {
    return { ok: false, status: 403, error: t.errNotIn };
  }
  if (Number(player.removed) === 1) {
    return { ok: false, status: 403, error: t.errRemoved };
  }

  // The question being answered has to be the one open now. A phone that has
  // fallen behind could otherwise answer the previous question late, or the
  // next one early.
  if (quiz.status !== "RUNNING" || quiz.currentIndex !== index || !quiz.startsAt || !quiz.endsAt) {
    return closed;
  }
  const opens = quiz.startsAt.getTime();
  const closes = quiz.endsAt.getTime();
  if (receivedAt < opens || receivedAt > closes + ANSWER_GRACE_MS) return closed;

  const choice = choiceRes.rows[0];
  if (!choice || String(choice.questionId) !== quiz.questionIds[index]) {
    return { ok: false, status: 400, error: t.errNotOption };
  }
  const correct = Number(choice.isCorrect) === 1;
  const points = pointsFor(correct, receivedAt - opens, closes - opens);
  const playerId = String(player.id);

  // A player may change their answer until the question closes - misclicks
  // on a phone are common, and being stuck with one is the commonest
  // complaint. The answer standing at the close is the one that counts, and
  // it is scored on when *it* was given: otherwise tapping anything at once
  // and switching to the right answer later would keep the fast-answer bonus.
  //
  // Both statements run as one transaction. The score is adjusted by the
  // difference between the new answer's points and the old one's, read in the
  // same transaction, so it always equals the sum of the answers on record.
  // Tapping the answer already chosen changes nothing - a double tap must not
  // cost points by restarting the clock.
  await db.batch(
    [
      {
        sql: `UPDATE LiveParticipant
              SET score = score + ? - COALESCE(
                (SELECT points FROM LiveAnswer WHERE participantId = ? AND questionIndex = ?), 0)
              WHERE id = ? AND NOT EXISTS (
                SELECT 1 FROM LiveAnswer WHERE participantId = ? AND questionIndex = ? AND choiceId = ?)`,
        args: [points, playerId, index, playerId, playerId, index, choiceId],
      },
      {
        sql: `INSERT INTO LiveAnswer (id, quizId, participantId, questionIndex, choiceId, correct, points, answeredAt)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?)
              ON CONFLICT (participantId, questionIndex) DO UPDATE SET
                choiceId = excluded.choiceId, correct = excluded.correct,
                points = excluded.points, answeredAt = excluded.answeredAt
              WHERE LiveAnswer.choiceId <> excluded.choiceId`,
        args: [randomUUID(), quiz.id, playerId, index, choiceId, correct ? 1 : 0, points, isoNow()],
      },
    ],
    "write"
  );
  return { ok: true };
}

/* ------------------------------- review ------------------------------- */

export type ReviewResult = { ok: true; asked: number; missed: LiveMissed[] } | { ok: false; status: number; error: string };

/**
 * The questions a player got wrong or did not answer, once the game is over.
 *
 * Only then: during the game the right answers belong to each question's own
 * reveal. The phone proves who it is with its token, as it does to answer, so
 * nobody reads another player's answers.
 */
export async function missedQuestions(code: string, token: unknown, lang: UiLang = "en"): Promise<ReviewResult> {
  const t = liveText[lang];
  if (typeof token !== "string") return { ok: false, status: 400, error: t.errBadRequest };

  const db = liveDb();
  const [quizRes, playerRes, answerRes] = await db.batch(
    [
      { sql: QUIZ_BY_CODE, args: [code] },
      { sql: `SELECT quizId, removed FROM LiveParticipant WHERE tokenHash = ?`, args: [hashToken(token)] },
      {
        sql: `SELECT a.questionIndex AS questionIndex, a.choiceId AS choiceId, a.correct AS correct
              FROM LiveAnswer a JOIN LiveParticipant p ON p.id = a.participantId WHERE p.tokenHash = ?`,
        args: [hashToken(token)],
      },
    ],
    "read"
  );
  const quiz = toQuiz(quizRes.rows[0]);
  const player = playerRes.rows[0];
  if (!quiz || !player || String(player.quizId) !== quiz.id || Number(player.removed) === 1) {
    return { ok: false, status: 403, error: t.errNotIn };
  }
  if (quiz.status !== "FINISHED") return { ok: false, status: 409, error: t.errNotFinished };

  const given = new Map(answerRes.rows.map((r) => [Number(r.questionIndex), r]));
  // Ending the game in a question's get-ready seconds means nobody saw it.
  const asked = quiz.questionIds.slice(0, askedCount(quiz));
  const wrong = asked.flatMap((id, index) => (Number(given.get(index)?.correct ?? 0) === 1 ? [] : [{ id, index }]));
  if (wrong.length === 0) return { ok: true, asked: asked.length, missed: [] };

  const marks = wrong.map(() => "?").join(", ");
  const args = wrong.map((w) => w.id);
  const [questionRes, choiceRes] = await db.batch(
    [
      {
        sql: `SELECT q.id AS id, q.body AS body, q.diagramUrl AS diagramUrl, s.bilingual AS bilingual
              FROM Question q JOIN QuestionSet s ON s.id = q.questionSetId WHERE q.id IN (${marks})`,
        args,
      },
      {
        sql: `SELECT id, questionId, text, isCorrect FROM Choice WHERE questionId IN (${marks}) ORDER BY "order"`,
        args,
      },
    ],
    "read"
  );
  const questionOf = new Map(questionRes.rows.map((r) => [String(r.id), r]));
  const missed = wrong.flatMap(({ id, index }): LiveMissed[] => {
    const q = questionOf.get(id);
    if (!q) return []; // deleted since
    const choices = choiceRes.rows.filter((r) => String(r.questionId) === id);
    const chosen = given.get(index);
    return [
      {
        index,
        body: String(q.body),
        diagramUrl: q.diagramUrl ? String(q.diagramUrl) : null,
        bilingual: Number(q.bilingual) === 1,
        choices: choices.map((c) => ({ id: String(c.id), text: String(c.text) })),
        correctChoiceId: choices.filter((c) => Number(c.isCorrect) === 1).map((c) => String(c.id))[0] ?? null,
        chosenId: chosen ? String(chosen.choiceId) : null,
      },
    ];
  });
  return { ok: true, asked: asked.length, missed };
}

/* ------------------------------- results ------------------------------ */

/** How many of a game's questions actually opened. */
function askedCount(quiz: { currentIndex: number; startsAt: Date | null; finishedAt: Date | null; questionIds: string[] }) {
  const opened = quiz.startsAt && quiz.startsAt <= (quiz.finishedAt ?? new Date());
  return Math.max(0, Math.min(quiz.currentIndex + (opened ? 1 : 0), quiz.questionIds.length));
}


/**
 * Keeps each logged-in player's result on their account. Guests are counted
 * in the places but have nothing saved.
 *
 * Safe to run again: a result already saved is left as it is. That lets the
 * daily clean-up run it once more on every game it is about to delete, which
 * catches games the host never closed.
 */
export async function saveLiveResults(quizId: string): Promise<void> {
  const quiz = await prisma.liveQuiz.findUnique({
    where: { id: quizId },
    select: { title: true, questionIds: true, currentIndex: true, startsAt: true, finishedAt: true, createdAt: true },
  });
  if (!quiz) return;
  const asked = askedCount({ ...quiz, questionIds: JSON.parse(quiz.questionIds) as string[] });
  if (asked <= 0) return;

  const players = withRanks(
    await prisma.liveParticipant.findMany({
      where: { quizId, removed: false },
      orderBy: [{ score: "desc" }, { joinedAt: "asc" }],
      select: { id: true, name: true, score: true, studentId: true },
    })
  );
  const studentIds = players.flatMap((p) => p.studentId ?? []);
  if (studentIds.length === 0) return;

  const [right, accounts] = await Promise.all([
    prisma.liveAnswer.groupBy({ by: ["participantId"], where: { quizId, correct: true }, _count: { _all: true } }),
    // An account deleted since the game has nowhere to keep a result.
    prisma.user.findMany({ where: { id: { in: studentIds } }, select: { id: true } }),
  ]);
  const correctOf = new Map(right.map((r) => [r.participantId, r._count._all]));
  const exists = new Set(accounts.map((a) => a.id));
  const playedAt = quiz.createdAt.toISOString().replace("Z", "+00:00");

  const inserts = players
    .filter((p) => p.studentId && exists.has(p.studentId))
    .map((p) => ({
      sql: `INSERT OR IGNORE INTO LiveResult
              (id, studentId, quizId, title, playedAs, score, rank, players, correct, total, playedAt)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        randomUUID(),
        p.studentId,
        quizId,
        quiz.title,
        p.name,
        p.score,
        p.rank,
        players.length,
        correctOf.get(p.id) ?? 0,
        asked,
        playedAt,
      ],
    }));
  if (inserts.length > 0) await liveDb().batch(inserts, "write");
}

/* ------------------------------ retention ----------------------------- */

/**
 * Deletes games older than LIVE_RETENTION_DAYS, with their players and
 * answers (both cascade).
 *
 * Counted from creation, not from finishing, so a game a host never closed -
 * the laptop shut mid-quiz - is cleared on the same schedule instead of being
 * kept forever because it never reached FINISHED.
 *
 * Results of players who were logged in are saved first and stay. A game
 * whose results cannot be saved is left for the next day's run.
 */
export async function deleteOldLiveQuizzes(): Promise<number> {
  const cutoff = new Date(Date.now() - LIVE_RETENTION_DAYS * 24 * 60 * 60 * 1000);
  const withAccounts = await prisma.liveQuiz.findMany({
    where: { createdAt: { lt: cutoff }, participants: { some: { studentId: { not: null } } } },
    select: { id: true },
  });
  const unsaved: string[] = [];
  for (const { id } of withAccounts) {
    await saveLiveResults(id).catch((e) => {
      console.error("live results not saved:", id, e instanceof Error ? e.message : e);
      unsaved.push(id);
    });
  }
  const { count } = await prisma.liveQuiz.deleteMany({
    where: { createdAt: { lt: cutoff }, id: { notIn: unsaved } },
  });
  return count;
}
