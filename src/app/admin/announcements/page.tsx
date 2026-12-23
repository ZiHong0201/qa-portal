import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { SubmitButton } from "@/components/submit-button";
import {
  ANNOUNCEMENT_PLACEMENTS,
  formatWindow,
  isLive,
  isPlacement,
  isPopupPlacement,
  LOGIN_SWITCHES,
  POPUP_ORDER,
  type LoginSwitch,
  POPUP_PLACEMENTS,
} from "@/lib/announcements";
import { getLoginSwitches } from "@/lib/announcements.server";
import { centreLabel, getCentres } from "@/lib/centres";
import { canManageCentreKept, centreKeptWithin, currentVisibleCentreIds } from "@/lib/permissions";
import {
  deleteAnnouncement,
  toggleAnnouncementActive,
  deletePopupAd,
  movePopupAd,
  togglePopupAdActive,
  switchLoginContent,
} from "@/lib/actions/announcements";

/**
 * The super admin's master switches for the login page. Others see where
 * they stand but cannot flip them, as they affect every centre's login.
 */
function LoginSwitches({ switches, canSwitch }: { switches: Record<LoginSwitch, boolean>; canSwitch: boolean }) {
  return (
    <section className="rounded-lg border border-gray-200 bg-white p-4">
      <h2 className="text-lg font-semibold">Login page</h2>
      <p className="mb-3 text-sm text-gray-500">
        Turn off to hide every text notice or image from the login pages at once, whatever each
        one is set to. Turning back on brings back those still live.
      </p>
      <ul className="flex flex-col gap-2">
        {(Object.keys(LOGIN_SWITCHES) as LoginSwitch[]).map((which) => {
          const on = switches[which];
          return (
            <li key={which} className="flex items-center justify-between gap-4 text-sm">
              <span>{LOGIN_SWITCHES[which].label}</span>
              <span className="flex items-center gap-3">
                <span
                  className={`rounded-full px-2 py-1 text-xs font-medium ${
                    on ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"
                  }`}
                >
                  {on ? "On" : "Off"}
                </span>
                {canSwitch ? (
                  <form action={switchLoginContent.bind(null, which, !on)}>
                    <SubmitButton pendingText="..." className="text-blue-600 hover:underline">
                      {on ? "Turn off" : "Turn on"}
                    </SubmitButton>
                  </form>
                ) : (
                  <SetBySuperAdmin />
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Live / Scheduled / Ended / Off, so the list says what each row is doing. */
function StatusBadge({
  item,
}: {
  item: { isActive: boolean; startsAt: Date | null; endsAt: Date | null };
}) {
  const now = new Date();

  let label: string;
  let className: string;

  if (!item.isActive) {
    label = "Off";
    className = "bg-gray-100 text-gray-500";
  } else if (isLive(item, now)) {
    label = "Live";
    className = "bg-green-100 text-green-700";
  } else if (item.startsAt && item.startsAt > now) {
    label = "Scheduled";
    className = "bg-sky-100 text-sky-700";
  } else {
    label = "Ended";
    className = "bg-amber-100 text-amber-700";
  }

  return (
    <span className={`rounded-full px-2 py-1 text-xs font-medium ${className}`}>{label}</span>
  );
}

const forCentres = { centres: { select: { centreId: true, centre: { select: { name: true } } } } };

/** Moves an image one place in the order; faint, and no button, at an end. */
function MoveButton({ id, direction, atEnd }: { id: string; direction: "up" | "down"; atEnd: boolean }) {
  const arrow = direction === "up" ? "▲" : "▼";
  const box = "flex h-6 w-7 items-center justify-center rounded";
  if (atEnd) return <span aria-hidden className={`${box} opacity-25`}>{arrow}</span>;
  return (
    <form action={movePopupAd.bind(null, id, direction)}>
      <SubmitButton
        pendingText="…"
        aria-label={direction === "up" ? "Show earlier" : "Show later"}
        className={`${box} text-blue-600 hover:bg-blue-50`}
      >
        {arrow}
      </SubmitButton>
    </form>
  );
}

/** What a centre's admin may not change: shown, but the super admin's. */
function SetBySuperAdmin() {
  return <span className="text-xs text-gray-400">Set by the super admin</span>;
}

export default async function AdminAnnouncementsPage() {
  // A centre's admin sees what their students see, and changes only what is
  // kept to their own centres.
  const visible = await currentVisibleCentreIds();
  const mayChange = (item: { centres: { centreId: string }[] }) =>
    canManageCentreKept(visible, item.centres.map((c) => c.centreId));
  const [announcements, popups, centres, loginSwitches] = await Promise.all([
    prisma.announcement.findMany({ where: centreKeptWithin(visible), orderBy: { createdAt: "desc" }, include: forCentres }),
    prisma.popupAd.findMany({ where: centreKeptWithin(visible), orderBy: POPUP_ORDER, include: forCentres }),
    getCentres(),
    getLoginSwitches(),
  ]);

  return (
    <div className="flex flex-col gap-10">
      {/* visible is null for the super admin alone: see currentVisibleCentreIds. */}
      <LoginSwitches switches={loginSwitches} canSwitch={visible === null} />

      <section>
        <div className="mb-2 flex items-center justify-between gap-4">
          <h1 className="text-2xl font-bold">Announcements</h1>
          <Link
            href="/admin/announcements/new"
            className="shrink-0 rounded-md bg-sky-600 px-4 py-2 text-white hover:bg-sky-700"
          >
            + New announcement
          </Link>
        </div>
        <p className="mb-4 text-sm text-gray-500">
          Scrolls right to left across the top of every page, or shows on the login page before
          students sign in - each notice says which. Any that are live at once share the same bar.
        </p>

        <ul className="flex flex-col gap-3">
          {announcements.map((item) => (
            <li key={item.id} className="rounded-lg border border-gray-200 bg-white p-4">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="font-medium break-words">{item.message}</p>
                  <p className="mt-0.5 text-sm text-gray-500">
                    {formatWindow(item.startsAt, item.endsAt)}
                    {` · ${isPlacement(item.placement) ? ANNOUNCEMENT_PLACEMENTS[item.placement] : item.placement}`}
                    {centres.length > 0 && ` · ${centreLabel(item.centres)}`}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2 text-sm">
                  <StatusBadge item={item} />
                  {!mayChange(item) ? <SetBySuperAdmin /> : (<>
                  <Link
                    href={`/admin/announcements/${item.id}/edit`}
                    className="text-blue-600 hover:underline"
                  >
                    Edit
                  </Link>
                  <form action={toggleAnnouncementActive.bind(null, item.id, !item.isActive)}>
                    <SubmitButton pendingText="..." className="text-blue-600 hover:underline">
                      {item.isActive ? "Switch off" : "Switch on"}
                    </SubmitButton>
                  </form>
                  <form action={deleteAnnouncement.bind(null, item.id)}>
                    <SubmitButton pendingText="Deleting…" className="text-red-600 hover:underline">
                      Delete
                    </SubmitButton>
                  </form>
                  </>)}
                </div>
              </div>
            </li>
          ))}
          {announcements.length === 0 && (
            <p className="text-gray-500">No announcements yet.</p>
          )}
        </ul>
      </section>

      <section>
        <div className="mb-2 flex items-center justify-between gap-4">
          <h2 className="text-2xl font-bold">Pop-up ads</h2>
          <Link
            href="/admin/announcements/popups/new"
            className="shrink-0 rounded-md bg-sky-600 px-4 py-2 text-white hover:bg-sky-700"
          >
            + New pop-up
          </Link>
        </div>
        <p className="mb-4 text-sm text-gray-500">
          Shown to students over the page once per sign-in, or beside the login form before they
          sign in - each image says which. When several are live, students swipe left and right
          through them in the order below. Use the arrows to change it; a new image goes first.
        </p>

        <ul className="flex flex-col gap-3">
          {popups.map((ad, i) => (
            <li key={ad.id} className="rounded-lg border border-gray-200 bg-white p-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex min-w-0 gap-3">
                  <div className="flex w-7 shrink-0 flex-col items-center justify-center text-sm text-gray-500">
                    {mayChange(ad) && <MoveButton id={ad.id} direction="up" atEnd={i === 0} />}
                    <span>{i + 1}</span>
                    {mayChange(ad) && <MoveButton id={ad.id} direction="down" atEnd={i === popups.length - 1} />}
                  </div>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={ad.imageUrl}
                    alt=""
                    className="h-16 w-16 shrink-0 rounded-md border border-gray-200 object-cover"
                  />
                  <div className="min-w-0">
                    <p className="font-medium break-words">{ad.title || "Untitled pop-up"}</p>
                    <p className="mt-0.5 text-sm text-gray-500">
                      {formatWindow(ad.startsAt, ad.endsAt)}
                      {` · ${isPopupPlacement(ad.placement) ? POPUP_PLACEMENTS[ad.placement] : ad.placement}`}
                      {centres.length > 0 && ` · ${centreLabel(ad.centres)}`}
                    </p>
                    {ad.linkUrl && (
                      <p className="mt-0.5 truncate text-xs text-gray-400">{ad.linkUrl}</p>
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2 text-sm">
                  <StatusBadge item={ad} />
                  {!mayChange(ad) ? <SetBySuperAdmin /> : (<>
                  <Link
                    href={`/admin/announcements/popups/${ad.id}/edit`}
                    className="text-blue-600 hover:underline"
                  >
                    Edit
                  </Link>
                  <form action={togglePopupAdActive.bind(null, ad.id, !ad.isActive)}>
                    <SubmitButton pendingText="..." className="text-blue-600 hover:underline">
                      {ad.isActive ? "Switch off" : "Switch on"}
                    </SubmitButton>
                  </form>
                  <form action={deletePopupAd.bind(null, ad.id)}>
                    <SubmitButton pendingText="Deleting…" className="text-red-600 hover:underline">
                      Delete
                    </SubmitButton>
                  </form>
                  </>)}
                </div>
              </div>
            </li>
          ))}
          {popups.length === 0 && <p className="text-gray-500">No pop-up ads yet.</p>}
        </ul>
      </section>
    </div>
  );
}
