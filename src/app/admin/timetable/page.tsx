import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { visibleCentreIds } from "@/lib/permissions";
import { centresWithin, getCentres } from "@/lib/centres";
import { getGradeNames } from "@/lib/grades";
import { getSubjectNames } from "@/lib/subjects";
import { deleteClassSlot, toggleClassSlot } from "@/lib/actions/timetable";
import { SubmitButton } from "@/components/submit-button";
import { formatTime, WEEKDAYS_EN } from "@/lib/timetable";
import { SlotForm } from "./slot-form";

const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

export default async function AdminTimetablePage() {
  const session = await auth();
  const visible = session ? await visibleCentreIds(session) : [];

  const [slots, grades, subjects, allCentres] = await Promise.all([
    prisma.classSlot.findMany({
      where: visible === null ? {} : { centreId: { in: visible } },
      orderBy: [{ startTime: "asc" }, { grade: "asc" }],
      include: { centre: { select: { name: true } } },
    }),
    getGradeNames(),
    getSubjectNames(),
    getCentres(),
  ]);
  const centres = centresWithin(allCentres, visible);
  const showCentre = centres.length > 1;

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-bold">Timetable</h1>
        <p className="mt-1 max-w-3xl text-sm text-gray-600">
          The weekly classes. Each student sees their own centre&apos;s classes for their form and subjects under
          &ldquo;This week&apos;s classes&rdquo; on their home page. For a one-off change, like a public holiday or a
          moved lesson, post an announcement instead.
        </p>
      </div>

      <section className="rounded-2xl border border-gray-200 bg-white p-5">
        <h2 className="mb-4 text-lg font-semibold">Add a class</h2>
        <SlotForm centres={centres} grades={grades} subjects={subjects} />
      </section>

      <section className="rounded-2xl border border-gray-200 bg-white p-5">
        <h2 className="mb-4 text-lg font-semibold">The week</h2>
        {slots.length === 0 ? (
          <p className="text-sm text-gray-500">No classes yet. Add the first one above.</p>
        ) : (
          <div className="flex flex-col gap-5">
            {DAY_ORDER.map((day) => {
              const today = slots.filter((s) => s.weekday === day);
              if (today.length === 0) return null;
              return (
                <div key={day}>
                  <h3 className="mb-2 text-sm font-semibold text-gray-500">{WEEKDAYS_EN[day]}</h3>
                  <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200">
                    {today.map((s) => (
                      <li
                        key={s.id}
                        className={`flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2.5 text-sm ${s.isActive ? "" : "opacity-50"}`}
                      >
                        <span className="w-36 font-medium tabular-nums">
                          {formatTime(s.startTime)} – {formatTime(s.endTime)}
                        </span>
                        <span className="font-medium">
                          {s.grade} {s.subject}
                        </span>
                        <span className="text-gray-500">
                          {[s.teacher, s.place, showCentre ? s.centre.name : null].filter(Boolean).join(" · ")}
                        </span>
                        {!s.isActive && (
                          <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-600">Paused</span>
                        )}
                        <span className="ml-auto flex gap-3">
                          <form action={toggleClassSlot.bind(null, s.id)}>
                            <SubmitButton pendingText="Saving…" className="text-xs text-sky-700 hover:underline">
                              {s.isActive ? "Pause" : "Resume"}
                            </SubmitButton>
                          </form>
                          <form action={deleteClassSlot.bind(null, s.id)}>
                            <SubmitButton pendingText="Deleting…" className="text-xs text-red-600 hover:underline">
                              Delete
                            </SubmitButton>
                          </form>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
