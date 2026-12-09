import { auth } from "@/auth";
import { visibleCentreIds } from "@/lib/permissions";
import { getCentres, centresWithin } from "@/lib/centres";
import { getGradeNames } from "@/lib/grades";
import { getSubjectNames } from "@/lib/subjects";
import { getAdminQuests, getClassActivity } from "@/lib/class-quests.server";
import { createClassQuest, deleteClassQuest } from "@/lib/actions/class-quests";
import { SubmitButton } from "@/components/submit-button";
import { suggestedTarget } from "@/lib/class-quests";
import { QuestForm, type Suggestions } from "./quest-form";

export default async function AdminQuestsPage() {
  const session = await auth();
  const visible = session ? await visibleCentreIds(session) : [];

  const [quests, activity, grades, subjects, centres] = await Promise.all([
    getAdminQuests(visible),
    getClassActivity(visible),
    getGradeNames(),
    getSubjectNames(),
    getCentres(),
  ]);

  const suggestions: Suggestions = {};
  for (const row of activity) suggestions[`${row.grade}|${row.centreId ?? ""}`] = row.suggested;
  // A quest for a grade across every centre counts the whole grade, so its
  // suggestion comes from every centre's average added together.
  const byGrade = new Map<string, number>();
  for (const row of activity) byGrade.set(row.grade, (byGrade.get(row.grade) ?? 0) + row.average);
  for (const [grade, average] of byGrade) suggestions[`${grade}|`] = suggestedTarget(average);

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-bold">Class quests</h1>
        <p className="mt-1 max-w-3xl text-sm text-gray-600">
          A shared weekly target for a whole class. Every answer counts towards it, right or wrong. When
          the class gets there, each student who answered at least one question can claim the bonus from
          their home page.
        </p>
      </div>

      <section className="rounded-2xl border border-gray-200 bg-white p-5">
        <h2 className="mb-1 text-lg font-semibold">How much each class actually answers</h2>
        <p className="mb-4 text-sm text-gray-500">
          The last four full weeks, Monday to Sunday. Set targets against these numbers rather than class
          size: a target nobody can reach stops motivating anyone after the first week.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-gray-500">
              <tr>
                <th className="py-2 pr-4 font-medium">Class</th>
                <th className="py-2 pr-4 font-medium">Students</th>
                <th className="py-2 pr-4 font-medium">Answered last week</th>
                <th className="py-2 pr-4 font-medium">Answers, 4 weeks ago → last week</th>
                <th className="py-2 pr-4 font-medium">Weekly average</th>
                <th className="py-2 font-medium">Suggested target</th>
              </tr>
            </thead>
            <tbody>
              {activity.map((row) => (
                <tr key={`${row.grade}|${row.centreId}`} className="border-t border-gray-100">
                  <td className="py-2 pr-4 font-medium">
                    {row.grade} · {row.centreName ?? "No centre"}
                  </td>
                  <td className="py-2 pr-4">{row.students}</td>
                  <td className="py-2 pr-4">
                    {row.activeLastWeek} of {row.students}
                  </td>
                  <td className="py-2 pr-4 text-gray-600">{row.weeks.join(" → ")}</td>
                  <td className="py-2 pr-4">{row.average}</td>
                  <td className="py-2 font-semibold text-sky-800">{row.suggested}</td>
                </tr>
              ))}
              {activity.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-4 text-gray-500">
                    No students in your centres yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-2xl border border-gray-200 bg-white p-5">
        <h2 className="mb-4 text-lg font-semibold">New quest</h2>
        <QuestForm
          action={createClassQuest}
          grades={grades}
          subjects={subjects}
          centres={centresWithin(centres, visible)}
          allowEveryCentre={visible === null}
          suggestions={suggestions}
        />
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold">Quests</h2>
        {quests.length === 0 ? (
          <p className="text-sm text-gray-500">No quests yet.</p>
        ) : (
          <div className="flex flex-col gap-3">
            {quests.map((q) => {
              const pct = Math.min(100, (q.classCount / q.target) * 100);
              const done = q.classCount >= q.target;
              return (
                <div key={q.id} className="rounded-2xl border border-gray-200 bg-white p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold">{q.title}</p>
                      <p className="text-xs text-gray-500">
                        {q.grade} · {q.centreName ?? "Every centre"} · {q.subject ?? "Any subject"} · week of{" "}
                        {q.weekStart} · +{q.bonusPoints} marks each
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          done
                            ? "bg-emerald-100 text-emerald-800"
                            : q.daysLeft === 0
                              ? "bg-gray-100 text-gray-600"
                              : "bg-sky-100 text-sky-800"
                        }`}
                      >
                        {done ? "Reached" : q.daysLeft === 0 ? "Missed" : `${q.daysLeft} days left`}
                      </span>
                      {q.canDelete && (
                        <form action={deleteClassQuest.bind(null, q.id)}>
                          <SubmitButton pendingText="Deleting…" className="text-xs text-red-600 hover:underline">
                            Delete
                          </SubmitButton>
                        </form>
                      )}
                    </div>
                  </div>
                  <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-gray-100">
                    <div
                      className={`h-full rounded-full ${done ? "bg-emerald-500" : "bg-sky-500"}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <p className="mt-1.5 text-xs text-gray-600">
                    {q.classCount} / {q.target} answers · {q.contributors} of {q.classSize} students took part ·{" "}
                    {q.claims} claimed
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
