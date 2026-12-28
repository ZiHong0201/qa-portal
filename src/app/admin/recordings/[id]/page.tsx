import Link from "next/link";
import { auth } from "@/auth";
import { RecordingPlayer } from "@/components/recording-player";
import { brandInLook } from "@/lib/brand";
import { getLook } from "@/lib/seasons.server";
import { brandForCentreId } from "@/lib/brand.server";
import { recordingWatermark } from "@/lib/recordings";
import { recordingWithExchanges, videoForStaff } from "@/lib/recordings.server";
import { DueDateForm } from "./due-date-form";

const shortDay = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/** One recording for staff: the student's player to try out, and who has it until when. */
export default async function RecordingAdminPage(props: PageProps<"/admin/recordings/[id]">) {
  const { id } = await props.params;
  const session = await auth();
  const [recording, video] = await Promise.all([recordingWithExchanges(session, id), videoForStaff(session, id)]);

  return (
    <div className="max-w-4xl">
      <Link
        href={recording ? `/admin/recordings?centre=${recording.centreId}` : "/admin/recordings"}
        className="mb-3 inline-block text-sm text-sky-700 hover:underline"
      >
        ← Class recordings
      </Link>
      {!recording ? (
        <p className="text-gray-500">There is no such recording at your centres.</p>
      ) : (
        <>
          <h1 className="text-2xl font-bold">{recording.lesson}</h1>
          {video ? (
            <>
              <p className="mb-4 text-sm text-gray-500">
                What a student sees, with your name in place of theirs. The checks run as they do for a
                student, but a missed one does not log you out.
              </p>
              <RecordingPlayer
                src={`/api/recordings/${video.id}/video`}
                title={video.lesson}
                watermark={recordingWatermark(session?.user.name ?? "")}
                logo={brandInLook(await brandForCentreId(recording.centreId), (await getLook()).key).logo?.small ?? null}
                logoutTo={null}
              />
            </>
          ) : (
            <p className="text-sm text-gray-500">This recording has no Drive video yet, so it opens in Zoom.</p>
          )}

          <h2 className="mt-8 mb-2 font-medium">Students who have it</h2>
          {recording.purchases.length === 0 ? (
            <p className="text-sm text-gray-500">Nobody has exchanged for it yet.</p>
          ) : (
            <ul className="divide-y divide-gray-100 rounded-lg border border-gray-200 bg-white text-sm">
              {recording.purchases.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-3 py-2">
                  <span>
                    <span className="font-medium">{p.student}</span>{" "}
                    <span className="text-xs text-gray-500">exchanged on {shortDay(p.day)}</span>
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="text-xs text-gray-500">Can watch until</span>
                    <DueDateForm purchaseId={p.id} student={p.student} watchUntil={p.watchUntil} />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
