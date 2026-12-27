import Link from "next/link";
import { auth } from "@/auth";
import { RecordingPlayer } from "@/components/recording-player";
import { recordingWatermark } from "@/lib/recordings";
import { videoForStaff } from "@/lib/recordings.server";

/** Staff trying out a recording in the student's player. */
export default async function RecordingPreviewPage(props: PageProps<"/admin/recordings/[id]">) {
  const { id } = await props.params;
  const session = await auth();
  const video = await videoForStaff(session, id);

  return (
    <div className="max-w-4xl">
      <Link href="/admin/recordings" className="mb-3 inline-block text-sm text-sky-700 hover:underline">
        ← Class recordings
      </Link>
      {video ? (
        <>
          <h1 className="text-2xl font-bold">{video.lesson}</h1>
          <p className="mb-4 text-sm text-gray-500">
            What a student sees, with your name in place of theirs. The checks run as they do for a
            student, but a missed one does not log you out.
          </p>
          <RecordingPlayer
            src={`/api/recordings/${video.id}/video`}
            title={video.lesson}
            watermark={recordingWatermark(session?.user.name ?? "")}
            logoutTo={null}
          />
        </>
      ) : (
        <p className="text-gray-500">This recording has no Drive video, or is not at one of your centres.</p>
      )}
    </div>
  );
}
