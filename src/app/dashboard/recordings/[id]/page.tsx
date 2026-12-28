import Link from "next/link";
import { auth } from "@/auth";
import { RecordingPlayer } from "@/components/recording-player";
import { brandInLook } from "@/lib/brand";
import { getLook } from "@/lib/seasons.server";
import { viewerBrand } from "@/lib/brand.server";
import { viewerBase } from "@/lib/front-door.server";
import { getUiLang } from "@/lib/i18n.server";
import { dateLocale } from "@/lib/i18n";
import { recordingWatermark } from "@/lib/recordings";
import { videoForStudent } from "@/lib/recordings.server";
import { rewardsText } from "@/lib/text/rewards";

/** One recording the student exchanged for, in the portal's own player. */
export default async function RecordingPage(props: PageProps<"/dashboard/recordings/[id]">) {
  const { id } = await props.params;
  const session = await auth();
  const lang = await getUiLang();
  const t = rewardsText[lang].gift;
  const [video, brand, look] = await Promise.all([videoForStudent(session!.user.id, id), viewerBrand(), getLook()]);

  return (
    <div>
      <Link href={`${await viewerBase()}/dashboard/recordings`} className="mb-3 inline-block text-sm text-sky-700 hover:underline">
        ← {t.backToRecordings}
      </Link>
      {video ? (
        <>
          <h1 className="text-2xl font-bold">{video.lesson}</h1>
          <p className="mb-4 text-sm text-gray-500">
            {video.subject} ·{" "}
            {new Date(`${video.day}T00:00:00Z`).toLocaleDateString(dateLocale(lang), {
              day: "numeric",
              month: "short",
              timeZone: "UTC",
            })}
          </p>
          <RecordingPlayer
            src={`/api/recordings/${video.id}/video`}
            title={video.lesson}
            watermark={recordingWatermark(session!.user.name ?? "")}
            logo={brandInLook(brand, look.key).logo?.small ?? null}
            logoutTo={brand.signedOutHome}
          />
        </>
      ) : (
        <p className="text-gray-500">{t.recordingUnavailable}</p>
      )}
    </div>
  );
}
