import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { CHOICE_STYLES, withRanks } from "@/lib/live";
import { formatDue, isLate } from "@/lib/deadline";
import { currentVisibleStudentsWhere } from "@/lib/permissions";

/**
 * Every student against every question of a set, laid out like the results of
 * a live quiz: what each chose, whether it was right, their marks and place -
 * plus who answered late and who has not started.
 *
 * Only students this person may see. Marks are summed over the set's active
 * questions, the same ones the student's own total for the set counts.
 */
export default async function SetResultsPage({ params }: PageProps<"/admin/sets/[id]/results">) {
  const { id } = await params;
  const [set, visible] = await Promise.all([
    prisma.questionSet.findUnique({
      where: { id },
      select: {
        title: true,
        subject: true,
        isReleased: true,
        dueAt: true,
        grades: { select: { grade: true } },
        questions: {
          where: { isActive: true },
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            body: true,
            type: true,
            points: true,
            partLabel: true,
            choices: {
              orderBy: { order: "asc" },
              select: { id: true, text: true, isCorrect: true },
            },
          },
        },
      },
    }),
    currentVisibleStudentsWhere(),
  ]);
  if (!set) notFound();
  const { questions, dueAt } = set;
  const now = new Date();

  const person = { id: true, name: true, grade: true, centre: { select: { name: true } } } as const;
  const [answers, enrolled] = await Promise.all([
    prisma.submission.findMany({
      where: { question: { questionSetId: id, isActive: true }, student: visible },
      select: {
        questionId: true,
        studentId: true,
        selectedChoiceId: true,
        status: true,
        pointsAwarded: true,
        createdAt: true,
        student: { select: person },
      },
    }),
    // Who the set is for, to tell who has not started it.
    prisma.user.findMany({
      where: {
        AND: [
          visible,
          {
            suspendedAt: null,
            grade: { in: set.grades.map((g) => g.grade) },
            subjects: { some: { subject: set.subject } },
          },
        ],
      },
      orderBy: { name: "asc" },
      select: person,
    }),
  ]);

  const byStudent = new Map<string, typeof answers>();
  for (const a of answers) {
    const mine = byStudent.get(a.studentId);
    if (mine) mine.push(a);
    else byStudent.set(a.studentId, [a]);
  }

  const totalMarks = questions.reduce((sum, q) => sum + q.points, 0);
  const rows = withRanks(
    [...byStudent.values()]
      .map((mine) => ({
        student: mine[0].student,
        score: mine.reduce((sum, a) => sum + a.pointsAwarded, 0),
        answered: mine.length,
        pending: mine.filter((a) => a.status === "PENDING").length,
        late: mine.filter((a) => isLate(a.createdAt, dueAt)).length,
        answerTo: new Map(mine.map((a) => [a.questionId, a])),
      }))
      .sort((a, b) => b.score - a.score || a.student.name.localeCompare(b.student.name))
  );
  const notStarted = enrolled.filter((s) => !byStudent.has(s.id));
  const finished = rows.filter((r) => r.answered === questions.length).length;
  const pending = rows.reduce((sum, r) => sum + r.pending, 0);
  const average = rows.length ? rows.reduce((sum, r) => sum + r.score, 0) / rows.length : 0;
  const overdue = dueAt !== null && now > dueAt;

  // The centre is only worth a mention to someone who sees more than one.
  const centres = new Set([...enrolled, ...rows.map((r) => r.student)].map((s) => s.centre?.name));
  const about = (s: (typeof enrolled)[number]) =>
    [s.grade, centres.size > 1 && (s.centre?.name ?? "No centre")].filter(Boolean).join(" · ");

  const perQuestion = questions.map((q) => {
    const these = answers.filter((a) => a.questionId === q.id);
    const marked = these.filter((a) => a.status !== "PENDING");
    return {
      answered: these.length,
      right: these.filter((a) => a.status === "CORRECT").length,
      marked: marked.length,
      // Marks won out of marks on offer, which for multiple choice is the
      // share who got it right. Answers still waiting for a mark are left out.
      pct: marked.length
        ? Math.round(
            (marked.reduce((sum, a) => sum + a.pointsAwarded, 0) / (marked.length * q.points || 1)) * 100
          )
        : null,
    };
  });

  return (
    <div>
      <Link href={`/admin/sets/${id}`} className="text-sm text-sky-700 hover:underline">
        ← {set.title}
      </Link>
      <h1 className="mt-1 mb-1 text-2xl font-bold">{set.title}: results</h1>
      <p className="text-sm text-gray-500">
        {set.grades.map((g) => g.grade).join(", ")} · {set.subject} · {questions.length} questions ·{" "}
        {totalMarks} marks
        {dueAt && (
          <>
            {" "}
            · <span className={overdue ? "font-medium text-red-700" : ""}>
              {overdue ? "Was due" : "Due"} {formatDue(dueAt)}
            </span>
          </>
        )}
      </p>
      <p className="mb-6 text-sm text-gray-500">
        {rows.length} started · {finished} finished · {notStarted.length} not started
        {rows.length > 0 && (
          <>
            {" "}
            · average {average.toFixed(1)}/{totalMarks}
          </>
        )}
        {pending > 0 && (
          <>
            {" "}
            ·{" "}
            <Link href="/admin/review" className="text-sky-700 hover:underline">
              {pending} answer{pending === 1 ? "" : "s"} waiting to be marked
            </Link>
          </>
        )}
      </p>

      {rows.length === 0 ? (
        <p className="rounded-2xl border border-gray-200 bg-white p-6 text-sm text-gray-500">
          {set.isReleased ? "Nobody has answered this set yet." : "This set is not released yet."}
        </p>
      ) : (
        <>
          {/* Wide on purpose - one column per question - so it scrolls sideways
              inside its own box rather than widening the page. */}
          <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white">
            <table className="min-w-full text-sm">
              <thead className="bg-gray-50 text-xs text-gray-500">
                <tr>
                  <th className="px-3 py-2 text-left">#</th>
                  <th className="sticky left-0 bg-gray-50 px-3 py-2 text-left">Student</th>
                  <th className="px-3 py-2 text-right">Marks</th>
                  <th className="px-3 py-2 text-right">Answered</th>
                  <th className="px-3 py-2 text-left">Status</th>
                  {questions.map((q, i) => {
                    const right = q.choices.findIndex((c) => c.isCorrect);
                    return (
                      <th key={q.id} className="px-1.5 py-2 text-center font-medium" title={stemOf(q.body)}>
                        Q{i + 1}
                        <span className="block text-[10px] text-emerald-600">
                          {q.type === "FREE_RESPONSE" ? `/${q.points}` : letterAt(right)}
                        </span>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {rows.map((r) => (
                  <tr key={r.student.id}>
                    <td className="px-3 py-1.5 text-gray-400 tabular-nums">{r.rank}</td>
                    <td className="sticky left-0 max-w-[12rem] truncate bg-white px-3 py-1.5 font-medium">
                      <Link href={`/admin/students/${r.student.id}`} className="hover:underline">
                        {r.student.name}
                      </Link>
                      <span className="block truncate text-xs font-normal text-gray-400">
                        {about(r.student)}
                      </span>
                    </td>
                    <td className="px-3 py-1.5 text-right font-semibold tabular-nums">
                      {r.score}/{totalMarks}
                    </td>
                    <td className="px-3 py-1.5 text-right text-gray-600 tabular-nums">
                      {r.answered}/{questions.length}
                    </td>
                    <td className="px-3 py-1.5 whitespace-nowrap">
                      <Status
                        done={r.answered === questions.length}
                        late={r.late}
                        overdue={overdue}
                      />
                    </td>
                    {questions.map((q) => {
                      const a = r.answerTo.get(q.id);
                      if (!a) {
                        return (
                          <td key={q.id} className="px-1.5 py-1.5 text-center text-gray-300" title="No answer">
                            –
                          </td>
                        );
                      }
                      const late = isLate(a.createdAt, dueAt);
                      const waiting = a.status === "PENDING";
                      const text =
                        q.type === "FREE_RESPONSE"
                          ? waiting
                            ? "…"
                            : String(a.pointsAwarded)
                          : letterAt(q.choices.findIndex((c) => c.id === a.selectedChoiceId));
                      const colour = waiting
                        ? "bg-gray-100 text-gray-600"
                        : a.pointsAwarded >= q.points
                          ? "bg-emerald-100 text-emerald-700"
                          : a.pointsAwarded > 0
                            ? "bg-amber-100 text-amber-700"
                            : "bg-rose-100 text-rose-700";
                      return (
                        <td
                          key={q.id}
                          className="px-1 py-1"
                          title={`${waiting ? "Waiting to be marked" : `${a.pointsAwarded}/${q.points} marks`}${late ? " · late" : ""}`}
                        >
                          <span
                            className={`mx-auto flex h-6 min-w-6 items-center justify-center rounded px-1 text-xs font-bold ${colour} ${
                              late ? "ring-2 ring-amber-400" : ""
                            }`}
                          >
                            {text}
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-gray-50 text-xs text-gray-500">
                <tr>
                  <td />
                  <td className="sticky left-0 bg-gray-50 px-3 py-2 font-medium">Class score</td>
                  <td colSpan={3} />
                  {perQuestion.map((q, i) => (
                    <td key={questions[i].id} className="px-1 py-2 text-center tabular-nums">
                      {q.pct === null ? "–" : `${q.pct}%`}
                    </td>
                  ))}
                </tr>
              </tfoot>
            </table>
          </div>
          <p className="mt-2 text-xs text-gray-500">
            Green is full marks, amber some, red none. Grey “…” is waiting to be marked.
            {dueAt && " A yellow outline was answered after the deadline."}
          </p>
        </>
      )}

      {notStarted.length > 0 && (
        <>
          <h2 className="mt-8 mb-2 font-semibold">Not started ({notStarted.length})</h2>
          <ul className="flex flex-wrap gap-2">
            {notStarted.map((s) => (
              <li key={s.id}>
                <Link
                  href={`/admin/students/${s.id}`}
                  className="block rounded-full border border-gray-200 bg-white px-3 py-1 text-sm hover:border-sky-300"
                >
                  {s.name} <span className="text-xs text-gray-400">{about(s)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}

      {questions.length > 0 && <h2 className="mt-8 mb-2 font-semibold">Questions</h2>}
      <ol className="flex flex-col gap-2">
        {questions.map((q, i) => {
          const right = q.choices.findIndex((c) => c.isCorrect);
          const s = perQuestion[i];
          return (
            <li key={q.id} className="rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm">
              <p>
                <span className="font-semibold">
                  Q{i + 1}
                  {q.partLabel && ` ${q.partLabel}`}.
                </span>{" "}
                {stemOf(q.body)}
              </p>
              <p className="mt-1 text-xs text-gray-500">
                {q.type === "FREE_RESPONSE" ? (
                  <>
                    Written answer, {q.points} marks · {s.answered} answered · {s.marked} marked
                  </>
                ) : (
                  <>
                    Answer:{" "}
                    <span className="font-medium text-emerald-700">
                      {right >= 0 ? `${letterAt(right)}. ${q.choices[right].text}` : "?"}
                    </span>{" "}
                    · {s.right} of {s.answered} right
                  </>
                )}
              </p>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function Status({ done, late, overdue }: { done: boolean; late: number; overdue: boolean }) {
  const [text, colour] = done
    ? late > 0
      ? ["Finished late", "bg-amber-100 text-amber-700"]
      : ["Finished", "bg-green-100 text-green-700"]
    : overdue
      ? ["Overdue", "bg-red-100 text-red-700"]
      : ["In progress", "bg-sky-100 text-sky-800"];
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${colour}`}>{text}</span>;
}

function letterAt(index: number): string {
  return index >= 0 ? CHOICE_STYLES[index % CHOICE_STYLES.length].letter : "?";
}

/** The question itself, without a passage stacked above it, trimmed for a list. */
function stemOf(body: string, limit = 160): string {
  const stem = body.split("──────────").pop()!.replace(/\s+/g, " ").trim();
  return stem.length > limit ? `${stem.slice(0, limit).trimEnd()}…` : stem;
}
