import type { Metadata } from "next";
import { PortalBackdrop } from "@/components/festive/backdrops";
import { getLook } from "@/lib/seasons.server";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { Nav } from "@/components/nav";
import { PetCompanion } from "@/components/pet-companion";
import { InstallBanner } from "@/components/pwa";
import { PushBanner, PushSync } from "@/components/push-notices";
import { QuestionHintProvider } from "@/components/question-hint-context";
import { AnnouncementBar } from "@/components/announcement-bar";
import { PopupAds } from "@/components/popup-ads";
import {
  getLiveAnnouncements,
  getLivePopupAds,
} from "@/lib/announcements.server";
import { PetLookProvider } from "@/components/pet-look";
import { SuspendedNotice } from "@/components/suspended-notice";
import { getStudentNav } from "@/lib/points";
import { isStaff, visibleCentreIds } from "@/lib/permissions";
import { getUiLang } from "@/lib/i18n.server";
import { UiLangProvider } from "@/components/ui-language";
import { brandMetadata } from "@/lib/brand";
import { brandForCentreId, viewerBrand } from "@/lib/brand.server";
import { hasIntroTour } from "@/lib/brand";
import { IntroTour } from "@/components/intro-tour";
import { NewYearFireworks } from "@/components/new-year-fireworks";
import { newYearsDay } from "@/lib/new-year";
import { keepToOwnAddress, viewerBase } from "@/lib/front-door.server";

// The tab title and icon (and an iPhone home-screen name and icon) in the
// student's centre's brand; staff and Mr Tan's own students get the root layout's.
export async function generateMetadata(): Promise<Metadata> {
  return brandMetadata(await viewerBrand());
}

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // auth() reads the JWT and touches no database, so resolving it first costs
  // nothing and lets the queries below go out together.
  const [session, picked] = await Promise.all([auth(), getUiLang()]);
  // A YH Ideal student at /dashboard (typed, or an old bookmark) moves to
  // /yhidealacademy/dashboard, and so on: the address bar always names the
  // student's own centre.
  await keepToOwnAddress();
  // A parent's pages are their own; the student side is not for them.
  if (session?.user.role === "PARENT") redirect("/parent");

  const isStudent = session?.user.role === "STUDENT";
  // Staff reach the scoreboard through here and read it in English, as they
  // do the rest of their pages.
  const lang = isStudent ? picked : "en";
  // The same cached query the nav makes, so checking for a suspension here
  // costs nothing extra: the nav below reuses this result. It also carries
  // the student's pet, which every decorative pet on the page draws, and
  // their centre, which decides the notices they see.
  const nav = session && isStudent ? await getStudentNav(session.user.id) : null;
  // The notices come from the data cache, so waiting for the centre first
  // costs no round trip.
  // Staff see their own centres' notices; the super admin, all of them.
  const staffCentres = session && !isStudent && isStaff(session) ? await visibleCentreIds(session) : null;
  const viewer = nav ? { centreId: nav.centreId } : staffCentres ? { centreIds: staffCentres } : "all";
  // The brand: for the icon on the add-to-phone banner. The nav's cached query again.
  const [announcements, popupAds, look, brand] = await Promise.all([
    getLiveAnnouncements(viewer),
    getLivePopupAds(viewer),
    getLook(),
    viewerBrand(),
  ]);

  const newYear = nav ? newYearsDay() : null;

  // A student still on the password they were given sets their own before
  // anything else. Read in the same cached query as the nav, so it costs
  // nothing; checked before the suspension, which the account page does not
  // show, so a suspended student can still replace a password they were given.
  if (nav?.mustChangePassword) redirect(`${await viewerBase()}/account`);

  // A suspended student sees only the notice, on every page under /dashboard.
  // Checked here rather than in the middleware because a suspension has to
  // bite on the next page load, and the session cookie would not learn of it
  // until the student logged in again.
  if (session && nav?.suspension) {
    return <SuspendedNotice name={session.user.name ?? ""} suspension={nav.suspension} />;
  }

  return (
    <UiLangProvider lang={lang}>
      <PetLookProvider value={nav?.pet ?? null}>
        <QuestionHintProvider>
          {/* isolate: the day's design (PortalBackdrop) sits behind the cards but
            above this grey. */}
          <div className="isolate min-h-screen bg-gray-50">
            {/* Above the sticky nav, so the ticker scrolls away once read rather
              than holding a strip of every screen for the rest of the session. */}
            <AnnouncementBar announcements={announcements} />
            <Nav />
            <PortalBackdrop look={look} />
            {/* Extra room at the bottom on a phone for a student's tab bar. */}
            <div className={`mx-auto max-w-4xl px-4 py-8 ${isStudent ? "pb-28 md:pb-8" : ""}`}>
              {isStudent && <PushBanner />}
              <InstallBanner icon={brand.icons.apple} />
              {children}
            </div>
            <PetCompanion />
            {session && isStudent && <PushSync userId={session.user.id} />}
            {/* The walk through the home page, for students of a centre that has it. */}
            {session && nav && hasIntroTour(await brandForCentreId(nav.centreId)) && (
              <IntroTour userId={session.user.id} homePath={`${await viewerBase()}/dashboard`} />
            )}
            {session && <PopupAds ads={popupAds} userId={session.user.id} />}
            {session && newYear && <NewYearFireworks userId={session.user.id} {...newYear} />}
          </div>
        </QuestionHintProvider>
      </PetLookProvider>
    </UiLangProvider>
  );
}
