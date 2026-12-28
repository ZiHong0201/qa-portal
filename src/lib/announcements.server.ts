import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/prisma";
import { CACHE_TAGS } from "@/lib/cache-tags";
import {
  LOGIN_SWITCHES,
  POPUP_ORDER,
  type LoginSwitch,
  showsAsPopup,
  showsBesideLogin,
  showsInBar,
  showsOnLogin,
} from "@/lib/announcements";
import { centreForLink } from "@/lib/centres";
import type { FrontDoorSlug } from "@/lib/front-door";
import { seasonalNotices } from "@/lib/seasons";
import { getLook } from "@/lib/seasons.server";

export type LiveAnnouncement = { id: string; message: string };

/**
 * Whose notices to show: one centre's students (null: a student with no
 * centre yet, who sees only what goes to every centre), staff of some centres
 * (what those centres' students see), or "all" for the super admin, who sees
 * everything that is running anywhere.
 */
export type NoticeViewer = { centreId: string | null } | { centreIds: string[] } | "all";

// A notice with no centre rows goes to every centre.
function shownTo(viewer: NoticeViewer, centreIds: string[]) {
  if (viewer === "all" || centreIds.length === 0) return true;
  if ("centreIds" in viewer) return centreIds.some((id) => viewer.centreIds.includes(id));
  return viewer.centreId !== null && centreIds.includes(viewer.centreId);
}

export type LivePopupAd = {
  id: string;
  title: string | null;
  imageUrl: string;
  linkUrl: string | null;
};

// A start or end time as milliseconds, so it survives the data cache, which
// stores results as JSON and would hand a Date back as a string.
type Window = { startsAt: number | null; endsAt: number | null };

const toMs = (d: Date | null) => (d ? d.getTime() : null);

// Started and not yet expired. A null start or end means that side of the
// window is open. Checked on every request rather than in the query, so a
// cached list still switches a notice on or off at the minute it was set to.
function isLive(row: Window, now: number) {
  return (row.startsAt === null || row.startsAt <= now) && (row.endsAt === null || row.endsAt >= now);
}

// Every switched-on notice and pop-up, whatever its window, kept in the data
// cache because both layouts read them on every page. Admins change them a
// few times a week, and the announcement actions drop the cached copy when
// they do; the hour is only a backstop.
const getSwitchedOn = unstable_cache(
  async () => {
    const [announcements, popupAds, switches] = await Promise.all([
      prisma.announcement.findMany({
        where: { isActive: true },
        // Oldest first so the ticker reads in the order the notices were
        // written, rather than reshuffling as new ones are added.
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          message: true,
          placement: true,
          startsAt: true,
          endsAt: true,
          centres: { select: { centreId: true } },
        },
      }),
      prisma.popupAd.findMany({
        where: { isActive: true },
        // In the admin's order; any not yet moved come newest first.
        orderBy: POPUP_ORDER,
        select: {
          id: true,
          title: true,
          imageUrl: true,
          linkUrl: true,
          placement: true,
          startsAt: true,
          endsAt: true,
          centres: { select: { centreId: true } },
        },
      }),
      prisma.portalSetting.findMany({
        where: { key: { in: Object.values(LOGIN_SWITCHES).map((s) => s.key) } },
      }),
    ]);
    const off = new Set(switches.filter((s) => s.value === "false").map((s) => s.key));
    return {
      loginSwitches: {
        text: !off.has(LOGIN_SWITCHES.text.key),
        image: !off.has(LOGIN_SWITCHES.image.key),
      } satisfies Record<LoginSwitch, boolean>,
      announcements: announcements.map(({ centres, ...a }) => ({
        ...a,
        centreIds: centres.map((c) => c.centreId),
        startsAt: toMs(a.startsAt),
        endsAt: toMs(a.endsAt),
      })),
      popupAds: popupAds.map(({ centres, ...p }) => ({
        ...p,
        centreIds: centres.map((c) => c.centreId),
        startsAt: toMs(p.startsAt),
        endsAt: toMs(p.endsAt),
      })),
    };
  },
  ["switched-on-announcements"],
  { tags: [CACHE_TAGS.announcements], revalidate: 3600 }
);

/** The pop-up ads running right now for `viewer`, in the admin's order. */
export async function getLivePopupAds(viewer: NoticeViewer): Promise<LivePopupAd[]> {
  const now = Date.now();
  const { popupAds } = await getSwitchedOn();
  return popupAds
    .filter((p) => showsAsPopup(p.placement) && isLive(p, now) && shownTo(viewer, p.centreIds))
    .map(({ id, title, imageUrl, linkUrl }) => ({ id, title, imageUrl, linkUrl }));
}

/** The notices on screen right now for `viewer`, oldest first. */
export async function getLiveAnnouncements(viewer: NoticeViewer): Promise<LiveAnnouncement[]> {
  const now = Date.now();
  const [{ announcements }, look] = await Promise.all([getSwitchedOn(), getLook()]);
  return [
    ...announcements
      .filter((a) => showsInBar(a.placement) && isLive(a, now) && shownTo(viewer, a.centreIds))
      .map(({ id, message }) => ({ id, message })),
    // Holiday wishes (lib/seasons), to everyone, after the admins' notices.
    ...seasonalNotices(look.key),
  ];
}

/** The super admin's master switches for the login page. */
export async function getLoginSwitches(): Promise<Record<LoginSwitch, boolean>> {
  return (await getSwitchedOn()).loginSwitches;
}

/**
 * What a centre's login page shows before anyone signs in: the text notices
 * and images set to show there that go to every centre or to this door's own
 * centre, each kind only while its master switch is on.
 */
export async function getLoginPageContent(
  door: FrontDoorSlug
): Promise<{ notices: LiveAnnouncement[]; images: LivePopupAd[] }> {
  const now = Date.now();
  const [{ announcements, popupAds, loginSwitches }, centre, look] = await Promise.all([
    getSwitchedOn(),
    centreForLink(door),
    getLook(),
  ]);
  const viewer = { centreId: centre?.id ?? null };
  return {
    notices: loginSwitches.text
      ? [
          ...announcements
            .filter((a) => showsOnLogin(a.placement) && isLive(a, now) && shownTo(viewer, a.centreIds))
            .map(({ id, message }) => ({ id, message })),
          ...seasonalNotices(look.key),
        ]
      : [],
    images: loginSwitches.image
      ? popupAds
          .filter((p) => showsBesideLogin(p.placement) && isLive(p, now) && shownTo(viewer, p.centreIds))
          .map(({ id, title, imageUrl, linkUrl }) => ({ id, title, imageUrl, linkUrl }))
      : [],
  };
}
