import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { dayKey } from "@/lib/check-in";
import { isWatchable, newerFirst, LATEST_RECORDING_COST, OLDER_RECORDING_COST } from "@/lib/recordings";
import {
  canManageRecordings,
  lastSync,
  recordingsCentre,
  serviceAccountEmail,
  syncSetupProblems,
} from "@/lib/recordings.server";
import { SyncButton } from "./sync-button";

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Kuala_Lumpur",
  });

const shortDay = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

export default async function RecordingsAdminPage() {
  const session = await auth();
  if (!(await canManageRecordings(session))) redirect("/admin");

  const centre = await recordingsCentre();
  const [recordings, sync] = await Promise.all([
    prisma.classRecording.findMany({
      select: {
        id: true,
        grade: true,
        subject: true,
        className: true,
        lesson: true,
        day: true,
        startTime: true,
        minutes: true,
        deletesOn: true,
        _count: { select: { purchases: true } },
        purchases: { select: { cost: true } },
      },
    }),
    lastSync(),
  ]);
  recordings.sort(newerFirst);

  const problems = syncSetupProblems();
  const robot = serviceAccountEmail();
  const today = dayKey();

  return (
    <div className="max-w-5xl">
      <h1 className="mb-1 text-2xl font-bold">Class recordings</h1>
      <p className="mb-6 max-w-2xl text-sm text-gray-600">
        Zoom recordings from <span className="font-medium">recordings.csv</span> in Google Drive, for{" "}
        {centre?.name ?? "YH Ideal Academy"} students. They are copied in every hour. A student sees
        the recordings of their own form and subject: the latest costs {LATEST_RECORDING_COST} points,
        older ones {OLDER_RECORDING_COST}, and each can be watched until Zoom deletes it.
      </p>

      {problems.length > 0 && (
        <div className="mb-6 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="mb-1 font-medium">The Drive sync is not set up yet</p>
          <ul className="list-disc pl-5">
            {problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </div>
      )}
      {robot && (
        <p className="mb-4 text-sm text-gray-600">
          The CSV must be shared (Viewer) with <span className="font-mono text-gray-900">{robot}</span>.
        </p>
      )}

      <div className="mb-8 flex flex-wrap items-start justify-between gap-4 rounded-lg border border-gray-200 bg-white p-4">
        <div className="text-sm">
          <p className="font-medium">Last sync</p>
          {!sync ? (
            <p className="text-gray-500">Not synced yet.</p>
          ) : sync.ok ? (
            <p className="text-gray-700">
              {when(sync.at)} · {sync.added} new, {sync.updated} updated
              {sync.skipped.length > 0 && `, ${sync.skipped.length} skipped`}
            </p>
          ) : (
            <p className="text-rose-700">
              {when(sync.at)} · failed: {sync.error}
            </p>
          )}
          {sync && sync.skipped.length > 0 && (
            <ul className="mt-2 list-disc pl-5 text-xs text-amber-800">
              {sync.skipped.map((s) => (
                <li key={`${s.line}-${s.reason}`}>
                  Row {s.line}: {s.reason}
                </li>
              ))}
            </ul>
          )}
        </div>
        <SyncButton />
      </div>

      <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-left text-xs text-gray-500 uppercase">
            <tr>
              <th className="px-3 py-2">Lesson</th>
              <th className="px-3 py-2">Class</th>
              <th className="px-3 py-2">Date</th>
              <th className="px-3 py-2">Length</th>
              <th className="px-3 py-2">Zoom deletes</th>
              <th className="px-3 py-2 text-right">Exchanges</th>
              <th className="px-3 py-2 text-right">Points</th>
            </tr>
          </thead>
          <tbody>
            {recordings.map((r) => {
              const live = isWatchable(r.deletesOn, today);
              return (
                <tr key={r.id} className={`border-t border-gray-100 ${live ? "" : "text-gray-400"}`}>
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
                    {!live && " (gone)"}
                  </td>
                  <td className="px-3 py-2 text-right">{r._count.purchases}</td>
                  <td className="px-3 py-2 text-right">{r.purchases.reduce((sum, p) => sum + p.cost, 0)}</td>
                </tr>
              );
            })}
            {recordings.length === 0 && (
              <tr>
                <td colSpan={7} className="px-3 py-6 text-center text-gray-500">
                  No recordings yet. They appear here after the first sync.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
