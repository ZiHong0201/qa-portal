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
import { cancelMaintenanceWindow, saveMaintenanceReason, switchMaintenance } from "@/lib/actions/maintenance";
import { getMaintenanceState } from "@/lib/maintenance.server";
import {
  MAX_MAINTENANCE_REASON,
  formatMaintenanceUntil,
  toMaintenanceUntil,
  toMalaysianLocal,
} from "@/lib/maintenance";
import { MaintenanceScheduleForm } from "./maintenance-schedule-form";
import { PetItemsForm } from "./pet-items-form";
import { PetCollectionForm } from "./pet-collection-form";
import { AutoApproveForm } from "./auto-approve-form";
import { approvedToday, autoApprovePausedToday, getAutoApprove, missingDefaultSubjects } from "@/lib/auto-approve.server";
import { getPetCollection, getPetPricing } from "@/lib/pet-house.server";
import { dayKey } from "@/lib/check-in";
import { MasterDataTabs } from "./tabs";

export default async function MasterDataPage() {
  // Checked here as well as in the layout: Next renders the two side by side,
  // so the layout's redirect alone would still send this page's data along.
  if (!(await isSuperAdmin(await auth()))) redirect("/admin");
  const [grades, subjects, centres, gameOn, maintenance, petPricing, petCollection, autoApprove, approved, paused, missing] = await Promise.all([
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
    getMaintenanceState(),
    getPetPricing(),
    getPetCollection(),
    getAutoApprove(),
    approvedToday(),
    autoApprovePausedToday(),
    missingDefaultSubjects(),
  ]);
  const backAt = formatMaintenanceUntil(maintenance.until);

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
      <MasterDataTabs current="General" />
      <p className="mb-6 text-sm text-gray-500">
        Manage the grades, subjects and centres available when creating question sets and student
        accounts.
      </p>

      <div
        className={`mb-3 rounded-lg border p-4 ${
          maintenance.on ? "border-amber-300 bg-amber-50" : "border-gray-200 bg-white"
        }`}
      >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-gray-800">
            Maintenance mode is{" "}
            <span className={maintenance.on ? "text-amber-700" : "text-gray-500"}>
              {maintenance.on ? "on" : "off"}
            </span>
            {maintenance.on && backAt && <span className="font-normal text-gray-600"> · back {backAt.en}</span>}
          </p>
          <p className="mt-1 text-xs text-gray-500">
            {maintenance.forcedByEnv
              ? "Forced on by the MAINTENANCE_MODE variable in Vercel. Remove it there and redeploy to end it."
              : maintenance.on
                ? `Students and parents at every centre see the maintenance page${
                    maintenance.inWindow && !maintenance.switchOn ? " until the scheduled window ends" : ""
                  }. Staff can still use /admin.`
                : "Turning it on shows every centre's students and parents the maintenance page, within about 20 seconds."}
          </p>
        </div>
        {!maintenance.forcedByEnv && maintenance.switchOn && (
          <form action={switchMaintenance.bind(null, false)}>
            <SubmitButton
              pendingText="Saving…"
              className="rounded-md bg-sky-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-sky-700"
            >
              Turn off
            </SubmitButton>
          </form>
        )}
      </div>
      {maintenance.forcedByEnv
        ? maintenance.reason && (
            <p className="mt-3 whitespace-pre-line text-xs text-gray-600">Reason shown: {maintenance.reason}</p>
          )
        : (
        // One form, so the reason typed here is saved by whichever button is
        // pressed: with the switch, or on its own while maintenance is on or a
        // window is scheduled.
        <form
          action={maintenance.switchOn ? saveMaintenanceReason : switchMaintenance.bind(null, true)}
          className="mt-3"
        >
          <label className="block text-xs font-medium text-gray-700">
            Reason shown on the maintenance page (optional)
            <textarea
              // Remounted when the saved reason changes, so the box shows what was saved.
              key={maintenance.reason ?? ""}
              name="reason"
              rows={2}
              maxLength={MAX_MAINTENANCE_REASON}
              defaultValue={maintenance.reason ?? ""}
              placeholder="e.g. We're moving to a faster server. 我们正在搬迁到更快的服务器。"
              className="mt-1 block w-full rounded-md border border-gray-300 bg-white px-2 py-1.5 text-xs font-normal"
            />
          </label>
          <p className="mt-1 text-xs text-gray-500">
            Shown exactly as typed, to every centre, so write it in both languages if you want both. Leave it
            empty to show the usual message.
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {maintenance.switchOn ? (
              <SubmitButton
                pendingText="Saving…"
                className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
              >
                Save reason
              </SubmitButton>
            ) : (
              <>
                <input
                  name="until"
                  maxLength={60}
                  placeholder="Back at (optional), e.g. 202612222330"
                  className="w-64 rounded-md border border-gray-300 bg-white px-2 py-1.5 text-xs"
                />
                <SubmitButton
                  pendingText="Saving…"
                  className="rounded-md border border-amber-400 bg-amber-100 px-3 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-200"
                >
                  Turn on
                </SubmitButton>
                {maintenance.window && (
                  <SubmitButton
                    formAction={saveMaintenanceReason}
                    pendingText="Saving…"
                    className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
                  >
                    Save reason for the scheduled window
                  </SubmitButton>
                )}
              </>
            )}
          </div>
        </form>
      )}
      {!maintenance.forcedByEnv && (
        <div className="mt-4 border-t border-gray-200 pt-3">
          <p className="mb-2 text-xs font-medium text-gray-700">
            Scheduled window (Malaysian time)
            {maintenance.window && (
              <span className="font-normal text-gray-500">
                {" "}
                · {maintenance.inWindow ? "on now, " : ""}
                {formatMaintenanceUntil(toMaintenanceUntil(maintenance.window.start))?.en} to{" "}
                {formatMaintenanceUntil(toMaintenanceUntil(maintenance.window.end))?.en}
              </span>
            )}
          </p>
          <div className="flex flex-wrap items-end gap-3">
            <MaintenanceScheduleForm
              start={maintenance.window ? toMalaysianLocal(maintenance.window.start) : undefined}
              end={maintenance.window ? toMalaysianLocal(maintenance.window.end) : undefined}
            />
            {maintenance.window && (
              <form action={cancelMaintenanceWindow}>
                <SubmitButton
                  pendingText="Saving…"
                  className="rounded-md px-2 py-1.5 text-xs font-medium text-red-600 hover:underline"
                >
                  {maintenance.inWindow ? "End now" : "Cancel schedule"}
                </SubmitButton>
              </form>
            )}
          </div>
          <p className="mt-2 text-xs text-gray-500">
            Maintenance turns on and off by itself at these times. The end time is shown on the
            maintenance page as when the portal is back, along with the reason above if one is saved.
          </p>
        </div>
      )}
      </div>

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

      <AutoApproveForm settings={autoApprove} approvedToday={approved} paused={paused} missing={missing} />
      <PetItemsForm pricing={petPricing} today={dayKey()} />
      <PetCollectionForm collection={petCollection} />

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
