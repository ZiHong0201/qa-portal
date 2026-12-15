import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { isSuperAdmin } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import {
  createCentre,
  createGrade,
  createSubject,
  deleteCentre,
  deleteGrade,
  deleteSubject,
} from "@/lib/actions/masterData";
import { AddForm } from "./add-form";
import { CentreName } from "./centre-row";
import { SubmitButton } from "@/components/submit-button";
import { switchMinigame } from "@/lib/actions/minigame";
import { isMinigameEnabled } from "@/lib/minigame.server";

export default async function MasterDataPage() {
  // Checked here as well as in the layout: Next renders the two side by side,
  // so the layout's redirect alone would still send this page's data along.
  if (!(await isSuperAdmin(await auth()))) redirect("/admin");
  const [grades, subjects, centres, gameOn] = await Promise.all([
    prisma.grade.findMany({ orderBy: [{ order: "asc" }, { name: "asc" }] }),
    prisma.subject.findMany({ orderBy: { name: "asc" } }),
    prisma.centre.findMany({
      orderBy: [{ order: "asc" }, { name: "asc" }],
      include: {
        _count: {
          select: { students: true, teachers: true, catalogueItems: true, announcements: true, popupAds: true },
        },
      },
    }),
    isMinigameEnabled(),
  ]);

  const [setGradeCounts, studentGradeCounts, setSubjectCounts, studentSubjectCounts] =
    await Promise.all([
      prisma.questionSetGrade.groupBy({ by: ["grade"], _count: true }),
      prisma.user.groupBy({ by: ["grade"], where: { role: "STUDENT" }, _count: true }),
      prisma.questionSet.groupBy({ by: ["subject"], _count: true }),
      prisma.studentSubject.groupBy({ by: ["subject"], _count: true }),
    ]);

  function usageFor(
    name: string,
    setCounts: { grade?: string | null; subject?: string | null; _count: number }[],
    studentCounts: { grade?: string | null; subject?: string | null; _count: number }[],
    key: "grade" | "subject"
  ) {
    const sets = setCounts.find((c) => c[key] === name)?._count ?? 0;
    const students = studentCounts.find((c) => c[key] === name)?._count ?? 0;
    return sets + students;
  }

  return (
    <div>
      <h1 className="mb-1 text-2xl font-bold">Master data</h1>
      <p className="mb-6 text-sm text-gray-500">
        Manage the grades, subjects and centres available when creating question sets and student
        accounts.
      </p>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gray-200 bg-white p-4">
        <div>
          <p className="text-sm font-medium text-gray-800">
            Daily game for students is{" "}
            <span className={gameOn ? "text-green-700" : "text-gray-500"}>{gameOn ? "on" : "off"}</span>
          </p>
          <p className="mt-1 text-xs text-gray-500">
            {gameOn
              ? "Every centre's students see Daily Game under Rewards and can play once a day after answering enough questions."
              : "The Daily Game link and page are hidden from every centre's students."}
          </p>
        </div>
        <form action={switchMinigame.bind(null, !gameOn)}>
          <SubmitButton
            pendingText="Saving…"
            className={
              gameOn
                ? "rounded-md border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
                : "rounded-md bg-sky-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-sky-700"
            }
          >
            {gameOn ? "Turn off" : "Turn on"}
          </SubmitButton>
        </form>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="rounded-lg border border-gray-200 bg-white p-4">
          <h2 className="mb-3 font-medium">Grades</h2>
          <ul className="mb-4 flex flex-col gap-2">
            {grades.map((g) => {
              const inUse = usageFor(g.name, setGradeCounts, studentGradeCounts, "grade");
              return (
                <li
                  key={g.id}
                  className="flex items-center justify-between rounded-md border border-gray-200 px-3 py-2 text-sm"
                >
                  <span>{g.name}</span>
                  {inUse === 0 ? (
                    <form action={deleteGrade.bind(null, g.id)}>
                      <SubmitButton pendingText="Deleting…" className="text-red-600 hover:underline">
                        Delete
                      </SubmitButton>
                    </form>
                  ) : (
                    <span className="text-xs text-gray-400">in use</span>
                  )}
                </li>
              );
            })}
            {grades.length === 0 && <p className="text-sm text-gray-500">No grades yet.</p>}
          </ul>
          <AddForm action={createGrade} placeholder="e.g. Form 6" buttonLabel="Add grade" />
        </div>

        <div className="rounded-lg border border-gray-200 bg-white p-4">
          <h2 className="mb-3 font-medium">Subjects</h2>
          <ul className="mb-4 flex flex-col gap-2">
            {subjects.map((s) => {
              const inUse = usageFor(s.name, setSubjectCounts, studentSubjectCounts, "subject");
              return (
                <li
                  key={s.id}
                  className="flex items-center justify-between rounded-md border border-gray-200 px-3 py-2 text-sm"
                >
                  <span>{s.name}</span>
                  {inUse === 0 ? (
                    <form action={deleteSubject.bind(null, s.id)}>
                      <SubmitButton pendingText="Deleting…" className="text-red-600 hover:underline">
                        Delete
                      </SubmitButton>
                    </form>
                  ) : (
                    <span className="text-xs text-gray-400">in use</span>
                  )}
                </li>
              );
            })}
            {subjects.length === 0 && <p className="text-sm text-gray-500">No subjects yet.</p>}
          </ul>
          <AddForm action={createSubject} placeholder="e.g. Mathematics" buttonLabel="Add subject" />
        </div>

        <div className="rounded-lg border border-gray-200 bg-white p-4">
          <h2 className="mb-1 font-medium">Centres</h2>
          <p className="mb-3 text-xs text-gray-500">
            Each student belongs to one centre. Students only see their own centre&apos;s scoreboard,
            and teachers only the students of the centres given to them on the Staff page.
          </p>
          <ul className="mb-4 flex flex-col gap-2">
            {centres.map((c) => {
              const k = c._count;
              const inUse = k.students + k.teachers + k.catalogueItems + k.announcements + k.popupAds;
              return (
                <li
                  key={c.id}
                  className="flex items-center justify-between rounded-md border border-gray-200 px-3 py-2 text-sm"
                >
                  <CentreName id={c.id} name={c.name} />
                  {inUse === 0 ? (
                    <form action={deleteCentre.bind(null, c.id)}>
                      <SubmitButton pendingText="Deleting…" className="text-red-600 hover:underline">
                        Delete
                      </SubmitButton>
                    </form>
                  ) : (
                    <span className="shrink-0 text-xs text-gray-400">
                      {k.students} student{k.students === 1 ? "" : "s"}
                      {k.teachers > 0 && `, ${k.teachers} teacher${k.teachers === 1 ? "" : "s"}`}
                    </span>
                  )}
                </li>
              );
            })}
            {centres.length === 0 && <p className="text-sm text-gray-500">No centres yet.</p>}
          </ul>
          <AddForm action={createCentre} placeholder="e.g. YH Ideal Academy" buttonLabel="Add centre" />
        </div>
      </div>
    </div>
  );
}
