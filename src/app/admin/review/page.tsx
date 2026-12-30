import { prisma } from "@/lib/prisma";
import { currentVisibleCentreIds, studentsIn } from "@/lib/permissions";
import { classKey, classLabel, classSubmissionWhere, reviewClasses } from "./classes.server";
import { CHECK_IN_TIME_ZONE } from "@/lib/check-in";
import { ClaudeMarkButton, MarkingToasts, MarkForm, type PaperPart, RemarkForm } from "./marking";
import { PaperCard, StemDetails } from "./paper-card";
import { auth } from "@/auth";
import { parseAutoNote } from "@/lib/auto-mark";
import { parseUndoneMark } from "@/lib/undone-mark";
import { notYetChecked } from "@/lib/auto-mark.server";
import { isSuperAdmin } from "@/lib/permissions";
import { Prisma } from "@/generated/prisma/client";
import Link from "next/link";

/** Marking with Claude runs from this page, a few answers to a request. */
export const maxDuration = 300;

/**
 * Answers shown at once. A page of 20 reads ~20 rows through the
 * (status, createdAt) index; the whole pending pile, at hundreds of students,
 * would be thousands of rows per load and a page too long to use.
 */
const PAGE_SIZE = 20;

/**
 * The marks listed under "Recently marked", where a wrong one can be changed
 * or undone. Recent only: a mark from last month is better changed with the
 * student in the room than from a list.
 */
const RECENT_COUNT = 15;
const RECENT_DAYS = 7;
/** Claude's own marks have a longer list: a teacher has not seen those yet. */
const CLAUDE_COUNT = 100;

const recentMark = {
  id: true,
  status: true,
  pointsAwarded: true,
  teacherComment: true,
  reviewedAt: true,
  answerText: true,
  reviewer: { select: { name: true } },
  student: { select: { name: true } },
  question: { select: { body: true, partLabel: true, points: true, explanation: true } },
  _count: { select: { photos: true } },
} satisfies Prisma.SubmissionSelect;
type RecentMark = Prisma.SubmissionGetPayload<{ select: typeof recentMark }>;

const waitingAnswer = {
  question: {
    include: {
      stem: { select: { body: true, diagramUrl: true } },
      questionSet: { select: { subject: true } },
    },
  },
  student: true,
  photos: { orderBy: { order: "asc" }, select: { url: true } },
} satisfies Prisma.SubmissionInclude;
type Waiting = Prisma.SubmissionGetPayload<{ include: typeof waitingAnswer }>;

/**
 * Oldest first, so nobody's answer waits behind newer ones. The id settles a
 * tie, so an answer can't fall between two pages.
 */
const oldestFirst = [{ createdAt: "asc" }, { id: "asc" }] satisfies Prisma.SubmissionOrderByWithRelationInput[];

/**
 * The page's answers as cards. The parts of one question that a student
 * answered on paper share the photo, so they make one card, with the photo on
 * it once. Any other answer is a card of its own.
 *
 * Such a card is never cut in two by the end of a page: it is whole on the
 * page that has its oldest answer, and not on the next.
 */
async function intoCards(rows: Waiting[]): Promise<Waiting[][]> {
  const keyOf = (s: Waiting) => `${s.studentId} ${s.question.stemId}`;
  const structured = new Map(rows.filter((s) => s.question.stemId).map((s) => [keyOf(s), s]));
  if (structured.size === 0) return rows.map((s) => [s]);

  const all = await prisma.submission.findMany({
    where: {
      status: "PENDING",
      OR: [...structured.values()].map((s) => ({ studentId: s.studentId, question: { stemId: s.question.stemId } })),
    },
    include: waitingAnswer,
    orderBy: oldestFirst,
  });
  const papers = new Map<string, Waiting[]>();
  for (const s of all) papers.set(keyOf(s), [...(papers.get(keyOf(s)) ?? []), s]);

  const here = new Set(rows.map((s) => s.id));
  const cards: Waiting[][] = [];
  const done = new Set<string>();
  for (const s of rows) {
    const key = keyOf(s);
    const parts = s.question.stemId ? papers.get(key) : undefined;
    if (!parts || parts.length < 2 || !parts.some((p) => p.photos.length > 0)) {
      cards.push([s]);
    } else if (!done.has(key)) {
      done.add(key);
      // In the order the paper prints them, whichever was sent first.
      if (here.has(parts[0].id)) {
        cards.push(parts.toSorted((a, b) => a.question.createdAt.getTime() - b.question.createdAt.getTime()));
      }
    }
  }
  return cards;
}

function recentSince(): Date {
  return new Date(Date.now() - RECENT_DAYS * 86_400_000);
}

/**
 * The question's own stem, without any passage stacked above it.
 *
 * Imported reading questions put the shared extract in the body, separated
 * from the stem by a rule, so that a student answering one card at a time can
 * still see what they are reading about. Here only the stem is wanted.
 */
function stemOf(body: string, limit = 120): string {
  const stem = body.split("──────────").pop()!.trim();
  return stem.length > limit ? `${stem.slice(0, limit).trimEnd()}…` : stem;
}

/**
 * The marking note, without repeating the label.
 *
 * Imported written questions store their expected answer as "Answer: pace",
 * which reads correctly to the student after they answer. Under the "Scheme:"
 * heading here that prefix just says the same thing twice.
 */
function schemeNote(explanation: string): string {
  return explanation.replace(/^Answer:\s*/i, "");
}

export default async function ReviewPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; class?: string }>;
}) {
  const { page: rawPage, class: rawClass } = await searchParams;
  const page = Math.max(1, Math.floor(Number(rawPage)) || 1);
  // A teacher marks their own centres' students; an admin marks everyone's.
  const centres = await currentVisibleCentreIds();
  const visible = studentsIn(centres);
  const classes = await reviewClasses(centres);
  // The class picked above the list, if it still has answers waiting.
  const chosen = classes.find((c) => c.key === rawClass) ?? null;
  const inClass = chosen ? classSubmissionWhere(chosen) : {};
  const classOrder = new Map(classes.map((c, i) => [c.key, i]));
  const totalWaiting = classes.reduce((n, c) => n + c.waiting, 0);
  const hrefFor = (cls: string | null, p = 1) => {
    const params = new URLSearchParams();
    if (cls) params.set("class", cls);
    if (p > 1) params.set("page", String(p));
    const qs = params.toString();
    return qs ? `/admin/review?${qs}` : "/admin/review";
  };

  // AND, not a spread: the class filter has its own `student` part, which
  // would otherwise replace the visibility one.
  const mine: Prisma.SubmissionWhereInput = { AND: [{ student: visible }, inClass] };
  const recently = (autoMarked: boolean | undefined, take: number) =>
    prisma.submission.findMany({
      // Newest marks first, through the reviewedAt index, so only a handful of
      // rows are read. Only written answers ever get a reviewedAt.
      where: {
        reviewedAt: { gte: recentSince() },
        status: { in: ["APPROVED", "REJECTED"] },
        autoMarked,
        AND: [mine],
      },
      select: recentMark,
      orderBy: { reviewedAt: "desc" },
      take,
    });
  // Marking with Claude is the super admin's alone, notes and list included.
  // Other staff see its marks among the recent ones, like any other.
  const canAskClaude = await isSuperAdmin(await auth());

  const [recent, byClaude, forClaude, rows] = await Promise.all([
    recently(canAskClaude ? false : undefined, RECENT_COUNT),
    canAskClaude ? recently(true, CLAUDE_COUNT) : [],
    canAskClaude ? prisma.submission.count({ where: { AND: [mine, notYetChecked()] } }) : 0,
    prisma.submission.findMany({
      where: { status: "PENDING", AND: [{ student: visible }, inClass] },
      include: waitingAnswer,
      orderBy: oldestFirst,
      skip: (page - 1) * PAGE_SIZE,
      // One extra, only to know whether there is a next page.
      take: PAGE_SIZE + 1,
    }),
  ]);
  const hasMore = rows.length > PAGE_SIZE;
  const cards = await intoCards(rows.slice(0, PAGE_SIZE));

  // The page's answers under a heading per class, classes in the order of the
  // tabs and oldest first within each, so a teacher always knows whose work
  // they are marking. An answer whose class is not in the list (it arrived
  // after the counts were read) still shows, under its own heading.
  const groups: { key: string; label: string; cards: Waiting[][] }[] = [];
  for (const card of cards) {
    const s = card[0];
    const key = classKey(s.student.centreId, s.student.grade, s.question.questionSet.subject);
    let group = groups.find((g) => g.key === key);
    if (!group) {
      const cls = classes.find((c) => c.key === key);
      group = {
        key,
        label: cls
          ? classLabel(cls)
          : classLabel({
              centreName: null,
              grade: s.student.grade,
              subject: s.question.questionSet.subject,
            }),
        cards: [],
      };
      groups.push(group);
    }
    group.cards.push(card);
  }
  groups.sort(
    (a, b) => (classOrder.get(a.key) ?? classes.length) - (classOrder.get(b.key) ?? classes.length)
  );

  // A class with nothing waiting stays as a tab, greyed, so the classes are
  // always there to see - but it does not draw the eye.
  const tab = (active: boolean, empty = false) =>
    `rounded-full border px-3 py-1 text-sm ${
      active
        ? "border-sky-700 bg-sky-700 text-white"
        : empty
          ? "border-gray-200 bg-gray-50 text-gray-400 hover:border-sky-300"
          : "border-gray-300 bg-white text-gray-700 hover:border-sky-400"
    }`;

  return (
    <MarkingToasts raised={cards.some((c) => c.length > 1)}>
      <h1 className="mb-1 text-2xl font-bold">
        Pending review{chosen && <span className="text-sky-800"> · {classLabel(chosen)}</span>}
      </h1>
      <p className="mb-4 text-sm text-gray-500">
        Pick a class to mark just its answers. Oldest first, {PAGE_SIZE} at a time; marked answers
        leave the list, so the next ones move up.
      </p>
      {classes.length === 0 ? (
        <p className="mb-6 text-sm text-gray-500">
          Answers are split by class - centre, form and subject. The classes come from the
          timetable, and from any answer waiting to be marked.
        </p>
      ) : (
        <nav aria-label="Classes" className="mb-6 flex flex-wrap gap-2">
          <Link href={hrefFor(null)} className={tab(!chosen)} aria-current={!chosen ? "page" : undefined}>
            All classes <span className="opacity-70">{totalWaiting}</span>
          </Link>
          {classes.map((c) => (
            <Link
              key={c.key}
              href={hrefFor(c.key)}
              className={tab(chosen?.key === c.key, c.waiting === 0)}
              aria-current={chosen?.key === c.key ? "page" : undefined}
            >
              {classLabel(c)} <span className="opacity-70">{c.waiting}</span>
            </Link>
          ))}
        </nav>
      )}
      {rawClass && !chosen && (
        <p className="mb-4 rounded-md bg-green-50 px-3 py-2 text-sm text-green-800">
          That class has nothing left to mark.
        </p>
      )}
      {/* Keyed by class, so a finished run's note does not follow to another. */}
      {canAskClaude && (
        <ClaudeMarkButton key={chosen?.key ?? "all"} classKey={chosen?.key ?? null} waiting={forClaude} />
      )}
      {cards.length === 0 && (
        <p className="text-gray-500">
          {page > 1
            ? "No more answers on this page."
            : chosen
              ? "Nothing waiting from this class."
              : "Nothing to review right now."}
        </p>
      )}
      {groups.map((g) => (
      <section key={g.key} className="mb-6">
      {/* Every group is headed, even with one class picked: the heading is
          what a teacher glances at to check whose answers these are. */}
      <h2 className="mb-2 flex items-baseline gap-2 text-base font-semibold text-sky-900">
        {g.label}
        <span className="text-xs font-normal text-gray-500">
          {g.cards.flat().length} on this page
        </span>
      </h2>
      <ul className="flex flex-col gap-4">
        {g.cards.map((card) => {
          const [s] = card;
          if (card.length > 1) {
            return <PaperCard key={`${s.studentId} ${s.question.stemId}`} {...paperCardProps(card, canAskClaude)} />;
          }
          const note = canAskClaude ? parseAutoNote(s.autoNote) : null;
          // A mark that was undone comes back as it was, ahead of anything
          // Claude suggested: the teacher had already been past that.
          const start = parseUndoneMark(s.undoneMark) ?? note;
          return (
          <li key={s.id} className="rounded-lg border border-gray-200 bg-white p-4">
            <p className="text-sm text-gray-500">
              {/* Only the last line of the body: a reading-comprehension
                  question carries its whole passage, and the row is a summary,
                  not the paper. The stem is what identifies the question. */}
              {s.student.name} ·{" "}
              {s.question.partLabel && (
                <span className="font-semibold text-gray-700">{s.question.partLabel} </span>
              )}
              &ldquo;{stemOf(s.question.body)}&rdquo; · up to {s.question.points} marks
            </p>
            <StemDetails stem={s.question.stem} />
            {/* With photos of working, the photos take the wide column and the
                scheme and marks sit beside them, staying in view while the
                teacher scrolls down a long solution. */}
            <div
              className={
                s.photos.length > 0
                  ? "md:grid md:grid-cols-[minmax(0,1fr)_17rem] md:items-start md:gap-4"
                  : ""
              }
            >
            {s.photos.length > 0 && (
              // The student's working, big enough to read; tap to open it
              // full size and zoom.
              <div className="my-3 flex flex-col gap-2">
                <p className="text-xs font-medium text-gray-500">
                  Working · {s.photos.length} photo{s.photos.length === 1 ? "" : "s"} · tap to open
                  full size
                </p>
                {s.photos.map((p, i) => (
                  <a key={p.url} href={p.url} target="_blank" rel="noreferrer">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={p.url}
                      alt={`Photo ${i + 1} of the student's working`}
                      className="max-h-[75vh] w-auto max-w-full rounded-md border border-gray-200"
                    />
                  </a>
                ))}
              </div>
            )}
            <div className={s.photos.length > 0 ? "md:sticky md:top-24 md:mt-3" : ""}>
            {s.answerText && (
              <p className="my-3 whitespace-pre-wrap rounded-md bg-gray-50 p-3">{s.answerText}</p>
            )}
            {/* What the marking scheme wants. Without it a one-word answer is
                unmarkable without going back to the PDF - the question body
                above only says "write the word that belongs in gap (37)". */}
            {s.question.explanation && (
              <p className="mb-3 whitespace-pre-wrap rounded-md border border-sky-100 bg-sky-50 px-3 py-2 text-sm text-sky-900">
                <span className="font-medium">Scheme:</span> {schemeNote(s.question.explanation)}
              </p>
            )}
            {note && (
              <p className="mb-3 rounded-md border border-violet-200 bg-violet-50 px-3 py-2 text-sm text-violet-950">
                <span className="font-medium">Claude left this for you:</span> {note.why}
                {note.points !== undefined && (
                  <span className="mt-0.5 block text-violet-800">
                    It would give {note.points}/{s.question.points}.
                    {start === note && " That is picked below, so tap another mark if you disagree."}
                  </span>
                )}
              </p>
            )}
            <MarkForm
              // Starts again when Claude's suggestion or an undone mark arrives.
              key={`${s.autoNote ?? ""}${s.undoneMark ?? ""}`}
              submissionId={s.id}
              maxPoints={s.question.points}
              points={start?.points}
              comment={start?.comment}
            />
            </div>
            </div>
          </li>
          );
        })}
      </ul>
      </section>
      ))}
      {(page > 1 || hasMore) && (
        <div className="mt-6 flex justify-between text-sm">
          {page > 1 ? (
            <Link href={hrefFor(chosen?.key ?? null, page - 1)} className="text-blue-600 hover:underline">
              &larr; Previous {PAGE_SIZE}
            </Link>
          ) : (
            <span />
          )}
          {hasMore && (
            <Link href={hrefFor(chosen?.key ?? null, page + 1)} className="text-blue-600 hover:underline">
              Next {PAGE_SIZE} &rarr;
            </Link>
          )}
        </div>
      )}

      {/* Where a wrong mark is put right after the Undo has gone: change the
          marks or comment, or send the answer back to be marked
          again. The student's points follow, since every total is summed
          from the answers when it is shown. */}
      {byClaude.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-1 text-lg font-semibold">Marked by Claude</h2>
          <p className="mb-4 text-sm text-gray-500">
            {byClaude.length === CLAUDE_COUNT ? `The last ${CLAUDE_COUNT} marks` : "Every mark"} it gave in the past{" "}
            {RECENT_DAYS} days. Open one to check it. If you change it, the student&apos;s points are
            corrected and they are told.
          </p>
          <MarkList marks={byClaude} />
        </section>
      )}
      {recent.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-1 text-lg font-semibold">Recently marked</h2>
          <p className="mb-4 text-sm text-gray-500">
            The last {RECENT_COUNT} marks from the past {RECENT_DAYS} days. Open one to change it;
            the student&apos;s points are corrected and they are told the mark changed.
          </p>
          <MarkList marks={recent} />
        </section>
      )}
    </MarkingToasts>
  );
}

/** What the card for a question answered on paper shows, from its waiting answers. */
function paperCardProps(parts: Waiting[], notes: boolean) {
  const { student, question } = parts[0];
  const photos = [...new Set(parts.flatMap((p) => p.photos.map((photo) => photo.url)))];
  return {
    student: student.name,
    stem: question.stem,
    photos,
    parts: parts.map((p): PaperPart => {
      const note = notes ? parseAutoNote(p.autoNote) : null;
      const start = parseUndoneMark(p.undoneMark) ?? note;
      const on = p.photos.map((photo) => photos.indexOf(photo.url) + 1);
      return {
        submissionId: p.id,
        label: p.question.partLabel,
        question: stemOf(p.question.body, 400),
        maxPoints: p.question.points,
        scheme: p.question.explanation ? schemeNote(p.question.explanation) : null,
        typed: p.answerText,
        onPhotos: on.length > 0 && on.length < photos.length ? `On photo ${on.join(" and ")}` : null,
        // That a photo is the teacher's to mark goes without saying here.
        note:
          note && (note.points !== undefined || on.length === 0)
            ? `${note.why}${note.points !== undefined ? ` It would give ${note.points}/${p.question.points}.` : ""}`
            : null,
        points: start?.points,
        comment: start?.comment || undefined,
      };
    }),
  };
}

/** Marks already given, each opening to the answer and a form to change it. */
function MarkList({ marks }: { marks: RecentMark[] }) {
  return (
    <ul className="flex flex-col gap-2">
      {marks.map((r) => (
        <li key={r.id} className="rounded-lg border border-gray-200 bg-white px-4 py-2.5">
          <details>
            <summary className="cursor-pointer text-sm">
              <span
                className={`font-semibold ${
                  r.status === "APPROVED" ? "text-green-700" : "text-red-700"
                }`}
              >
                {r.status === "APPROVED"
                  ? `${r.pointsAwarded}/${r.question.points}`
                  : `Wrong (0/${r.question.points})`}
              </span>{" "}
              · {r.student.name} ·{" "}
              {r.question.partLabel && (
                <span className="font-semibold text-gray-700">{r.question.partLabel} </span>
              )}
              <span className="text-gray-600">&ldquo;{stemOf(r.question.body, 80)}&rdquo;</span>
              <span className="text-gray-400">
                {" "}
                · {r.reviewer?.name ?? "staff"},{" "}
                {r.reviewedAt!.toLocaleString("en-GB", {
                  day: "numeric",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                  timeZone: CHECK_IN_TIME_ZONE,
                })}
              </span>
            </summary>
            {r.answerText && (
              <p className="mt-2 whitespace-pre-wrap rounded-md bg-gray-50 p-3 text-sm">
                {r.answerText}
              </p>
            )}
            {r.question.explanation && (
              <p className="mt-2 whitespace-pre-wrap rounded-md border border-sky-100 bg-sky-50 px-3 py-2 text-sm text-sky-900">
                <span className="font-medium">Scheme:</span> {schemeNote(r.question.explanation)}
              </p>
            )}
            {r._count.photos > 0 && (
              <p className="mt-2 text-xs text-gray-500">
                {r._count.photos} photo{r._count.photos === 1 ? "" : "s"} of working -
                undo the mark to see them in the pending list.
              </p>
            )}
            <RemarkForm
              submissionId={r.id}
              maxPoints={r.question.points}
              // Starts from the mark as it stands, 0 included, so opening
              // one to fix its comment cannot raise the marks.
              points={r.pointsAwarded}
              comment={r.teacherComment}
            />
          </details>
        </li>
      ))}
    </ul>
  );
}
