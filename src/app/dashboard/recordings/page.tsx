import Link from "next/link";
import { auth } from "@/auth";
import { getStudentBalance } from "@/lib/points";
import { getUiLang } from "@/lib/i18n.server";
import { dateLocale } from "@/lib/i18n";
import { viewerBase } from "@/lib/front-door.server";
import { rewardsText } from "@/lib/text/rewards";
import { recordingsForStudent } from "@/lib/recordings.server";
import { LinkIcon } from "@/components/nav-drawer";
import { RecordingButton } from "./recording-button";

/**
 * Class recordings: the recordings of the student's own classes, paid for with
 * the same points as the gift exchange. One with a Drive video opens in the
 * portal's own player (./[id]), the rest in Zoom. Only YH Ideal Academy has them,
 * so only its students have the link here; anyone else reaching the page
 * finds it empty. With the feature switched off on /admin/recordings, the
 * link goes and the page says so.
 *
 * A student who takes more than one subject can narrow the list to one with
 * the chips at the top (?subject=Physics).
 */
export default async function RecordingsPage(props: PageProps<"/dashboard/recordings">) {
  const session = await auth();
  const userId = session!.user.id;
  const lang = await getUiLang();
  const t = rewardsText[lang].gift;

  const [balance, { recordings, prices, free, open }, base] = await Promise.all([
    getStudentBalance(userId),
    recordingsForStudent(userId),
    viewerBase(),
  ]);
  const subjects = [...new Set(recordings.map((r) => r.subject))].sort();
  const asked = (await props.searchParams).subject;
  const subject = typeof asked === "string" && subjects.includes(asked) ? asked : null;
  const shown = subject ? recordings.filter((r) => r.subject === subject) : recordings;
  const chip = (active: boolean) =>
    `rounded-full border px-3 py-1 text-sm ${
      active ? "border-sky-600 bg-sky-600 text-white" : "border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
    }`;

  const shortDay = (day: string) =>
    new Date(`${day}T00:00:00Z`).toLocaleDateString(dateLocale(lang), {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    });

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-1 text-2xl font-bold">{t.recordingsTitle}</h1>
      <p className="mb-3 text-sm text-gray-500">{t.youHave(balance.balance)}</p>
      {open && (
        <p className="mb-6 rounded-lg border border-sky-100 bg-sky-50 px-3 py-2 text-sm text-sky-900">
          {free ? t.recordingsFree : t.recordingsNote(prices.latest, prices.older)}
        </p>
      )}

      {subjects.length > 1 && (
        <nav className="mb-4 flex flex-wrap gap-2" aria-label={t.recordingsTitle}>
          {/* Relative links, so the centre's address (/yhidealacademy/...) is kept. */}
          <Link href="?" className={chip(!subject)}>
            {t.allSubjects}
          </Link>
          {subjects.map((s) => (
            <Link key={s} href={`?subject=${encodeURIComponent(s)}`} className={chip(subject === s)}>
              {s}
            </Link>
          ))}
        </nav>
      )}

      <ul className="flex flex-col gap-2">
        {shown.map((r) => (
          <li
            key={r.id}
            className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-white p-3 ${
              r.purchased ? "border-emerald-200" : "border-gray-200"
            }`}
          >
            <div>
              <p className="flex flex-wrap items-center font-medium">
                <span className="mr-1.5 text-sky-600">
                  <LinkIcon href="/dashboard/recordings" />
                </span>
                {r.lesson}
                {r.isLatest && (
                  <span className="ml-2 rounded-full bg-sky-100 px-2 py-0.5 text-xs font-medium text-sky-700">
                    {t.latestBadge}
                  </span>
                )}
              </p>
              <p className="text-sm text-gray-500">{t.recordingWhen(shortDay(r.day), r.startTime, r.minutes)}</p>
              <p className="text-xs text-gray-400">{(r.ended ? t.watchEnded : r.purchased ? t.watchUntil : t.watchUntilIfNow)(shortDay(r.watchUntil))}</p>
            </div>
            {!r.ended && <RecordingButton
              recordingId={r.id}
              cost={r.cost}
              canAfford={r.cost === 0 || balance.balance >= r.cost}
              watch={
                !r.purchased ? null : r.inPortal ? { href: `${base}/dashboard/recordings/${r.id}` } : r.shareLink ? { zoom: r.shareLink } : null
              }
            />}
          </li>
        ))}
        {recordings.length === 0 && <p className="text-gray-500">{open ? t.noRecordings : t.recordingsClosed}</p>}
      </ul>
    </div>
  );
}
