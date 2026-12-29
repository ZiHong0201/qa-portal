import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { isQuestionLanguage } from "@/lib/bilingual";
import { formatDue } from "@/lib/deadline";
import { getUiLang } from "@/lib/i18n.server";
import { setsText } from "@/lib/text/sets";
import { FlashcardDeck, type FlashcardQuestion } from "./flashcard-deck";
import { viewerBase } from "@/lib/front-door.server";
import { parseExamPaper } from "@/lib/exam-paper";
import { chapterLabel, setTitleParts } from "@/lib/set-title";
import { SIMULATIONS_ON } from "@/lib/simulations";

export default async function StudentSetPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await auth();
  const base = await viewerBase();
  const userId = session!.user.id;
  const lang = await getUiLang();
  const t = setsText[lang];

  const student = await prisma.user.findUnique({
    where: { id: userId },
    select: { grade: true, questionLanguage: true, subjects: { select: { subject: true } } },
  });
  const subjectNames = student?.subjects.map((s) => s.subject) ?? [];

  const set = await prisma.questionSet.findUnique({
    where: { id },
    include: {
      questions: {
        where: { isActive: true },
        orderBy: { createdAt: "asc" },
        include: {
          choices: { orderBy: { order: "asc" } },
          submissions: {
            where: { studentId: userId },
            include: { photos: { orderBy: { order: "asc" }, select: { url: true } } },
          },
          stem: { select: { id: true, body: true, diagramUrl: true } },
        },
      },
      grades: true,
    },
  });
  if (
    !set ||
    !set.isActive ||
    !student?.grade ||
    !set.grades.some((g) => g.grade === student.grade) ||
    !subjectNames.includes(set.subject)
  )
    notFound();

  // An unreleased set shows its title and a locked note, never its questions.
  const cards: FlashcardQuestion[] = (set.isReleased ? set.questions : []).map((q) => {
    const submission = q.submissions[0];
    return {
      id: q.id,
      body: q.body,
      // Without this the deck cannot tell a written question from a
      // multiple-choice one, and a free-response question renders as an empty
      // list of options with nothing to answer in.
      type: q.type,
      answerMode: q.answerMode,
      diagramUrl: q.diagramUrl,
      // A part of a structured question: the shared intro and diagram go
      // above every part, so no part is answered without the diagram.
      stem: q.stem,
      partLabel: q.partLabel,
      points: q.points,
      choices: q.choices.map((c) => ({ id: c.id, text: c.text })),
      submission: submission
        ? {
            status: submission.status,
            pointsAwarded: submission.pointsAwarded,
            // Held back until the whole set is done - a timer on screen while
            // you are still thinking is pressure, not feedback.
            secondsTaken: submission.secondsTaken,
            answerText: submission.answerText,
            photos: submission.photos.map((p) => p.url),
            teacherComment: submission.teacherComment,
            byAi: submission.autoMarked,
          }
        : null,
      correctAnswerText: submission ? (q.choices.find((c) => c.isCorrect)?.text ?? null) : null,
      // A written answer waiting for its mark doesn't get the model answer yet:
      // the other parts may still be open.
      explanation: submission && submission.status !== "PENDING" ? q.explanation : null,
      hints: [q.hint1, q.hint2].filter((h): h is string => !!h),
    };
  });

  const parts = setTitleParts(set.title);
  const unfinished = cards.some((c) => !c.submission);
  // Written questions have their diagram beside their parts on a wide screen.
  const wide = cards.some((c) => c.type === "FREE_RESPONSE" && c.stem);
  const overdue = unfinished && set.dueAt !== null && set.dueAt < new Date();

  // Back to the list this set sits in: its subject, paper and Bahagian.
  const paper = parseExamPaper(set.paper);
  const backQuery = new URLSearchParams({
    subject: set.subject,
    ...(paper === "P1" && { paper: "P1" }),
    ...(paper && paper !== "P1" && { paper: "P2", section: paper.slice(2) }),
  }).toString();
  const backLabel = !paper
    ? t.allSubjectSets(set.subject)
    : paper === "P1"
      ? `${set.subject} · ${t.paper1}`
      : `${set.subject} · ${t.paper2} · ${t.section(paper.slice(2))}`;

  return (
    <div
      className={`${wide ? "lg:-mx-12 xl:-mx-32" : "mx-auto max-w-2xl"} sm:rounded-2xl sm:border sm:border-sky-100 sm:bg-gradient-to-b sm:from-sky-50 sm:to-white sm:shadow-sm ${wide ? "sm:p-4 lg:p-6" : "sm:p-6"}`}
    >
      <header className="mb-3 sm:mb-4">
        <Link
          href={`${base}/dashboard/sets?${backQuery}`}
          className="text-sm font-medium text-sky-600 hover:text-sky-800 hover:underline"
        >
          &larr; {backLabel}
        </Link>
        <h1 className="mt-2 text-xl leading-snug font-bold break-words text-sky-950 sm:text-2xl">
          {parts?.name ?? set.title}
        </h1>
        {parts && (
          <p className="text-sm text-sky-800">
            {chapterLabel(parts, set.subject, student.grade)} · {parts.topic}
          </p>
        )}
        {set.description && (
          // Folded, so the question is on the first screen of a phone.
          <details className="mt-1 text-sm text-sky-700">
            <summary className="inline-block cursor-pointer py-1 font-medium text-sky-600">{t.aboutSet}</summary>
            <p>{set.description}</p>
          </details>
        )}
        {set.dueAt && unfinished && (
          <p className={`mt-1 text-sm ${overdue ? "text-red-700" : "text-sky-800"}`}>
            <span className="font-medium">
              {(overdue ? t.overdue : t.due)(formatDue(set.dueAt, lang))}
            </span>
            {overdue && <span className="block">{t.overdueHelp}</span>}
          </p>
        )}
      </header>

      {SIMULATIONS_ON && set.isReleased && set.simulationUrl && (
        <div className="mb-6 overflow-hidden rounded-xl border border-sky-200 bg-white shadow-sm">
          <p className="border-b border-sky-100 bg-sky-50 px-3 py-2 text-sm font-semibold text-sky-700">
            {t.relatedSimulation}
          </p>
          <iframe
            src={set.simulationUrl}
            className="w-full"
            style={{ height: 500 }}
            sandbox="allow-scripts allow-same-origin allow-popups allow-forms"
            allow="fullscreen"
            allowFullScreen
            loading="lazy"
          />
        </div>
      )}

      {!set.isReleased ? (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-800">
          {t.notReleasedYet}
        </p>
      ) : cards.length > 0 ? (
        <FlashcardDeck
          questions={cards}
          studentId={userId}
          bilingual={set.bilingual}
          initialLanguage={
            isQuestionLanguage(student.questionLanguage) ? student.questionLanguage : "both"
          }
        />
      ) : (
        <p className="text-sky-700">{t.noQuestions}</p>
      )}
    </div>
  );
}
