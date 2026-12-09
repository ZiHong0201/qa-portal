import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { dayKey } from "@/lib/check-in";
import { isWatchable, newerFirst } from "@/lib/recordings";
import { headers } from "next/headers";
import {
  canManageRecordings,
  getRecordingPrices,
  importApiEnabled,
  lastImport,
  recordingsCentre,
} from "@/lib/recordings.server";
import { UploadForm } from "./upload-form";
import { PriceForm } from "./price-form";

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
  const [recordings, last, prices] = await Promise.all([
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
    lastImport(),
    getRecordingPrices(),
  ]);
  recordings.sort(newerFirst);

  const today = dayKey();
  const host = (await headers()).get("host") ?? "<portal address>";
  const apiUrl = `https://${host}/api/recordings/import`;

  return (
    <div className="max-w-5xl">
      <h1 className="mb-1 text-2xl font-bold">Class recordings</h1>
      <p className="mb-6 max-w-2xl text-sm text-gray-600">
        Zoom recordings for {centre?.name ?? "YH Ideal Academy"} students, from{" "}
        <span className="font-medium">recordings.csv</span>. A student sees the recordings of their
        own form and subject: the latest costs {prices.latest} points, older ones {prices.older}, and
        each can be watched until Zoom deletes it.
      </p>

      <section className="mb-6 rounded-lg border border-gray-200 bg-white p-4">
        <h2 className="mb-3 font-medium">Points per recording</h2>
        <PriceForm prices={prices} />
      </section>

      <div className="mb-6 grid gap-4 md:grid-cols-2">
        <section className="rounded-lg border border-gray-200 bg-white p-4">
          <h2 className="mb-1 font-medium">Add recordings</h2>
          <p className="mb-3 text-xs text-gray-500">
            Upload recordings.csv, or paste its rows with the header line. New classes are added,
            ones already here are updated, and none are ever removed - so the whole file or just
            the newest rows both work.
          </p>
          <UploadForm />
        </section>

        <section className="rounded-lg border border-gray-200 bg-white p-4 text-sm">
          <h2 className="mb-1 font-medium">Last import</h2>
          {!last ? (
            <p className="text-gray-500">Nothing imported yet.</p>
          ) : last.ok ? (
            <p className="text-gray-700">
              {when(last.at)} · {last.source === "api" ? "by API" : "uploaded"} · {last.added} new,{" "}
              {last.updated} updated
              {last.skipped.length > 0 && `, ${last.skipped.length} skipped`}
            </p>
          ) : (
            <p className="text-rose-700">
              {when(last.at)} · failed: {last.error}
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

          <h2 className="mt-5 mb-1 font-medium">Import API</h2>
          {importApiEnabled() ? (
            <>
              <p className="mb-2 text-xs text-gray-500">
                On. Another program can send the CSV with the token in RECORDINGS_IMPORT_TOKEN:
              </p>
              <pre className="overflow-x-auto rounded bg-gray-50 p-2 text-xs text-gray-800">
                {[
                  `curl -X POST ${apiUrl} \\`,
                  `  -H "Authorization: Bearer <token>" \\`,
                  `  -H "Content-Type: text/csv" \\`,
                  `  --data-binary @recordings.csv`,
                ].join("\n")}
              </pre>
            </>
          ) : (
            <p className="text-xs text-gray-500">
              Off. Set RECORDINGS_IMPORT_TOKEN in Vercel to a long random secret to let another
              program send the CSV to {apiUrl}.
            </p>
          )}
        </section>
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
                  No recordings yet. They appear here after the first last.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
