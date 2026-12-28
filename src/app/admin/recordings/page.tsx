import Link from "next/link";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { auth } from "@/auth";
import { canEditSubject, editableSubjects, isAdmin } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { dayKey } from "@/lib/check-in";
import { DRIVE_OFFER_DAYS, goneOn, isWatchable, newerFirst } from "@/lib/recordings";
import {
  getRecordingsEnabled,
  getRecordingPrices,
  getFreeStudents,
  getWatchDays,
  lastImport,
  recordingCentresFor,
  sharedTokenEnabled,
} from "@/lib/recordings.server";
import { SubmitButton } from "@/components/submit-button";
import { revokeKey, switchRecording, switchRecordings } from "@/lib/actions/recordings";
import { UploadForm } from "./upload-form";
import { AddLinkForm } from "./add-link-form";
import { getGradeNames } from "@/lib/grades";
import { PriceForm } from "./price-form";
import { FreeStudentsForm } from "./free-students-form";
import { MakeKeyForm } from "./make-key-form";
import { DriveVideoForm } from "./drive-video-form";
import { RecordingFilters, type RecordingStatus } from "./recording-filters";

const when = (d: string | Date) =>
  new Date(d).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Kuala_Lumpur",
  });

const shortDay = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

export default async function RecordingsAdminPage(props: PageProps<"/admin/recordings">) {
  const session = await auth();
  const centres = await recordingCentresFor(session);
  // Teachers see and add recordings, switch single ones, and keep their own
  // key. Prices, the centre's switch and other teachers' keys are an admin's.
  const admin = isAdmin(session);
  if (centres.length === 0) redirect("/admin");

  // Everything here is one centre's: its switch, prices, recordings and keys.
  // An admin of one centre only ever sees theirs; the super admin picks.
  const params = await props.searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const centre = centres.find((c) => c.id === one(params.centre)) ?? centres[0];

  const [recordings, last, prices, featureOn, teachers, subjects, grades, watchDays, freeStudents] = await Promise.all([
    prisma.classRecording.findMany({
      where: { centreId: centre.id },
      select: {
        id: true,
        grade: true,
        subject: true,
        lesson: true,
        day: true,
        startTime: true,
        minutes: true,
        deletesOn: true,
        driveFileId: true,
        enabled: true,
        uploadedById: true,
        uploadedBy: { select: { name: true } },
        _count: { select: { purchases: true } },
        purchases: { select: { cost: true } },
      },
    }),
    lastImport(),
    getRecordingPrices(centre.id),
    getRecordingsEnabled(centre.id),
    // Anyone who teaches at this centre can be given a key.
    prisma.user.findMany({
      where: {
        role: { in: ["TEACHER", "ADMIN"] },
        teachingCentres: { some: { centreId: centre.id } },
        ...(admin ? {} : { id: session!.user.id }),
      },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        recordingUploadKeys: {
          where: { centreId: centre.id, revokedAt: null },
          select: { id: true, hint: true, createdAt: true, lastUsedAt: true },
        },
      },
    }),
    // For the prompt a teacher's AI works from: the exact names the import matches.
    prisma.subject.findMany({ orderBy: { name: "asc" }, select: { name: true } }),
    getGradeNames(),
    getWatchDays(centre.id),
    getFreeStudents(centre.id),
  ]);
  recordings.sort(newerFirst);

  const today = dayKey();
  // A teacher adds links in their own subjects, as with question sets; an
  // admin in any.
  const mySubjects = await editableSubjects(session!);
  const linkSubjects = subjects.map((s) => s.name).filter((s) => canEditSubject(mySubjects, s));
  const statusOf = (r: (typeof recordings)[number]): RecordingStatus =>
    !isWatchable(goneOn(r), today) ? "gone" : r.enabled ? "live" : "off";

  // The list's filters, read from the address so a filtered view can be
  // bookmarked or shared. Each is offered only with values that occur.
  const filters = {
    form: one(params.form),
    subject: one(params.subject),
    by: one(params.by),
    status: one(params.status),
    q: one(params.q).trim(),
  };
  const sorted = (values: string[]) => [...new Set(values)].sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  const filterOptions = {
    forms: sorted(recordings.map((r) => r.grade)),
    subjects: sorted(recordings.map((r) => r.subject)),
    senders: [
      ...new Map(
        recordings.flatMap((r) => (r.uploadedById && r.uploadedBy ? [[r.uploadedById, r.uploadedBy.name] as const] : []))
      ),
    ]
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    anyUnsent: recordings.some((r) => !r.uploadedById),
  };
  const words = filters.q.toLowerCase().split(/s+/).filter(Boolean);
  const shown = recordings.filter(
    (r) =>
      (!filters.form || r.grade === filters.form) &&
      (!filters.subject || r.subject === filters.subject) &&
      (!filters.by || (filters.by === "none" ? !r.uploadedById : r.uploadedById === filters.by)) &&
      (!filters.status || statusOf(r) === filters.status) &&
      words.every((w) => `${r.lesson} ${r.day}`.toLowerCase().includes(w))
  );
  const host = (await headers()).get("host") ?? "<portal address>";
  const apiUrl = `https://${host}/api/recordings/import`;

  return (
    <div className="max-w-5xl">
      <h1 className="mb-1 text-2xl font-bold">Class recordings</h1>
      <p className="mb-4 max-w-2xl text-sm text-gray-600">
        Zoom recordings for {centre.name} students. A student sees the recordings of their own form
        and subject: the latest costs {prices.latest} points, older ones {prices.older}. Each opens in
        Zoom until Zoom deletes it; give it a Drive video in the list below and it plays inside the
        portal instead, and can be exchanged for until {DRIVE_OFFER_DAYS} days after the class.
      </p>

      {centres.length > 1 && (
        <nav className="mb-6 flex flex-wrap gap-2 text-sm" aria-label="Centre">
          {centres.map((c) => (
            <Link
              key={c.id}
              href={`/admin/recordings?centre=${c.id}`}
              className={`rounded-full border px-3 py-1 ${
                c.id === centre.id
                  ? "border-sky-600 bg-sky-600 text-white"
                  : "border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
              }`}
            >
              {c.name}
            </Link>
          ))}
        </nav>
      )}

      <section
        className={`mb-6 flex flex-wrap items-center justify-between gap-4 rounded-lg border p-4 ${
          featureOn ? "border-emerald-200 bg-emerald-50" : "border-rose-200 bg-rose-50"
        }`}
      >
        <div>
          <h2 className="font-medium">
            Recording exchange at {centre.name} is{" "}
            <span className={featureOn ? "text-emerald-700" : "text-rose-700"}>{featureOn ? "ON" : "OFF"}</span>
          </h2>
          <p className="text-sm text-gray-600">
            {featureOn
              ? "Students see the Recordings page (once there are recordings) and can exchange points to watch."
              : "Students do not see the Recordings page at all - not even recordings they already paid for. Nothing is lost: switching back on restores everything."}
          </p>
        </div>
        {admin ? (
          <form action={switchRecordings.bind(null, centre.id, !featureOn)}>
            <SubmitButton
              pendingText="Switching…"
              className={`rounded-md px-4 py-2 text-sm font-medium text-white ${
                featureOn ? "bg-rose-600 hover:bg-rose-700" : "bg-emerald-600 hover:bg-emerald-700"
              }`}
            >
              {featureOn ? "Turn off for all students" : "Turn on for students"}
            </SubmitButton>
          </form>
        ) : (
          <p className="text-xs text-gray-500">Only an admin can switch this.</p>
        )}
      </section>

      {admin && (
        <section className="mb-6 rounded-lg border border-gray-200 bg-white p-4">
          <h2 className="mb-3 font-medium">Points and due date</h2>
          <PriceForm prices={prices} days={watchDays} centreId={centre.id} />
          <h3 className="mt-5 mb-1 text-sm font-medium">Free for these students</h3>
          <FreeStudentsForm centreId={centre.id} students={freeStudents} />
        </section>
      )}

      <section className="mb-6 rounded-lg border border-gray-200 bg-white p-4 text-sm">
        <h2 className="mb-1 font-medium">{admin ? "Teachers' upload keys" : "Your upload key"}</h2>
        <p className="mb-3 text-xs text-gray-500">
          {admin
            ? `Each teacher records on their own Zoom account and sends their recordings.csv to the import address with their own key. What a key sends goes to ${centre.name}'s students, marked as that teacher's. Making a new key replaces the teacher's old one; revoking stops it at once.`
            : `Make your key here and paste the AI prompt into your own AI. It then sends each Zoom recording you give it to ${centre.name}'s students, marked as yours. Making a new key replaces your old one; revoking stops it at once.`}
        </p>
        <ul className="mb-4 divide-y divide-gray-100 rounded-md border border-gray-200">
          {teachers.map((t) => {
            const key = t.recordingUploadKeys[0];
            return (
              <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                <span className="font-medium">{t.name}</span>
                {key ? (
                  <span className="flex items-center gap-3 text-xs text-gray-600">
                    <span>
                      Key …{key.hint} · made {when(key.createdAt)} ·{" "}
                      {key.lastUsedAt ? `last used ${when(key.lastUsedAt)}` : "not used yet"}
                    </span>
                    <form action={revokeKey.bind(null, key.id)}>
                      <SubmitButton pendingText="Revoking…" className="text-rose-700 hover:underline">
                        Revoke
                      </SubmitButton>
                    </form>
                  </span>
                ) : (
                  <span className="text-xs text-gray-400">No key</span>
                )}
              </li>
            );
          })}
          {teachers.length === 0 && (
            <li className="px-3 py-2 text-xs text-gray-500">
              No staff work at {centre.name} yet. Give a teacher this centre on the Staff page first.
            </li>
          )}
        </ul>
        {teachers.length > 0 && (
          <MakeKeyForm
            centreId={centre.id}
            teachers={teachers.map((t) => ({ id: t.id, name: t.name }))}
            apiUrl={apiUrl}
            subjects={subjects.map((s) => s.name)}
            own={!admin}
          />
        )}
        <p className="mt-4 mb-1 text-xs text-gray-500">How a teacher sends their file:</p>
        <pre className="overflow-x-auto rounded bg-gray-50 p-2 text-xs text-gray-800">
          {[
            `curl -X POST ${apiUrl} \\`,
            `  -H "Authorization: Bearer <their key>" \\`,
            `  -H "Content-Type: text/csv" \\`,
            `  --data-binary @recordings.csv`,
          ].join("\n")}
        </pre>
        {sharedTokenEnabled() && (
          <p className="mt-2 text-xs text-gray-500">
            The shared RECORDINGS_IMPORT_TOKEN also still works, and files what it sends under YH
            Ideal Academy.
          </p>
        )}
      </section>

      <section className="mb-6 rounded-lg border border-sky-200 bg-white p-4">
        <h2 className="mb-1 font-medium">Add a recording link</h2>
        <p className="mb-3 text-xs text-gray-500">
          Paste a Zoom share link and say which class it was. It goes on {centre.name} students&apos;
          Recordings page straight away, marked as yours.
        </p>
        {linkSubjects.length === 0 ? (
          <p className="text-sm text-gray-500">
            You have no subjects yet. An admin can give you yours on the Staff page.
          </p>
        ) : (
          <AddLinkForm centreId={centre.id} grades={grades} subjects={linkSubjects} today={today} />
        )}
      </section>

      <div className="mb-6 grid gap-4 md:grid-cols-2">
        <section className="rounded-lg border border-gray-200 bg-white p-4">
          <h2 className="mb-1 font-medium">Add recordings by hand</h2>
          <p className="mb-3 text-xs text-gray-500">
            Upload recordings.csv, or paste its rows with the header line, for {centre.name}. New
            classes are added, ones already here are updated, and none are ever removed - so the
            whole file or just the newest rows both work.
          </p>
          <UploadForm centreId={centre.id} />
        </section>

        <section className="rounded-lg border border-gray-200 bg-white p-4 text-sm">
          <h2 className="mb-1 font-medium">Last import, any centre</h2>
          {!last ? (
            <p className="text-gray-500">Nothing imported yet.</p>
          ) : last.ok ? (
            <p className="text-gray-700">
              {when(last.at)} · {last.source === "api" ? "by API" : "uploaded"}
              {last.by && ` by ${last.by}`}
              {last.centre && ` for ${last.centre}`} · {last.added} new, {last.updated} updated
              {last.skipped.length > 0 && `, ${last.skipped.length} skipped`}
            </p>
          ) : (
            <p className="text-rose-700">
              {when(last.at)}
              {last.by && ` by ${last.by}`} · failed: {last.error}
            </p>
          )}
          {last && last.skipped.length > 0 && (
            <ul className="mt-2 list-disc pl-5 text-xs text-amber-800">
              {last.skipped.map((s) => (
                <li key={`${s.line}-${s.reason}`}>
                  Row {s.line}: {s.reason}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <RecordingFilters
        centreId={centre.id}
        values={filters}
        options={filterOptions}
        shown={shown.length}
        total={recordings.length}
      />

      <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-left text-xs text-gray-500 uppercase">
            <tr>
              <th className="px-3 py-2">Lesson</th>
              <th className="px-3 py-2">Class</th>
              <th className="px-3 py-2">Date</th>
              <th className="px-3 py-2">Length</th>
              <th className="px-3 py-2">Zoom deletes</th>
              <th className="px-3 py-2">Drive video</th>
              <th className="px-3 py-2">Sent by</th>
              <th className="px-3 py-2 text-right">Exchanges</th>
              <th className="px-3 py-2 text-right">Points</th>
              <th className="px-3 py-2 text-right">Students see it</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => {
              const live = isWatchable(goneOn(r), today);
              const inZoom = isWatchable(r.deletesOn, today);
              return (
                <tr
                  key={r.id}
                  className={`border-t border-gray-100 ${live && r.enabled ? "" : "text-gray-400"} ${r.enabled ? "" : "bg-gray-50"}`}
                >
                  <td className="px-3 py-2 font-medium">{r.lesson}</td>
                  <td className="px-3 py-2">
                    {r.grade} {r.subject}
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    {shortDay(r.day)} {r.startTime}
                  </td>
                  <td className="px-3 py-2">{r.minutes} min</td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    {shortDay(r.deletesOn)}
                    {!inZoom && " (gone)"}
                  </td>
                  <td className="px-3 py-2">
                    <DriveVideoForm recordingId={r.id} lesson={r.lesson} hasVideo={r.driveFileId !== null} />
                  </td>
                  <td className="px-3 py-2 text-gray-600">{r.uploadedBy?.name ?? "—"}</td>
                  <td className="px-3 py-2 text-right">
                    {r._count.purchases === 0 ? (
                      0
                    ) : (
                      <Link href={`/admin/recordings/${r.id}`} className="text-sky-700 hover:underline" title="Who, and until when">
                        {r._count.purchases}
                      </Link>
                    )}
                  </td>
                  <td className="px-3 py-2 text-right">{r.purchases.reduce((sum, p) => sum + p.cost, 0)}</td>
                  <td className="px-3 py-2 text-right">
                    <form action={switchRecording.bind(null, r.id, !r.enabled)}>
                      <SubmitButton
                        pendingText="…"
                        title={r.enabled ? "Hide this recording from every student" : "Show this recording to students again"}
                        className={`rounded-full px-3 py-0.5 text-xs font-medium ${
                          r.enabled
                            ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                            : "bg-gray-200 text-gray-600 hover:bg-gray-300"
                        }`}
                      >
                        {r.enabled ? "On" : "Off"}
                      </SubmitButton>
                    </form>
                  </td>
                </tr>
              );
            })}
            {recordings.length > 0 && shown.length === 0 && (
              <tr>
                <td colSpan={10} className="px-3 py-6 text-center text-gray-500">
                  No recordings match these filters.
                </td>
              </tr>
            )}
            {recordings.length === 0 && (
              <tr>
                <td colSpan={10} className="px-3 py-6 text-center text-gray-500">
                  No recordings for {centre.name} yet. They appear here once a teacher sends some,
                  or you add them above.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
