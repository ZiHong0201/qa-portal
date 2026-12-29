import Link from "next/link";
import { SantaHat } from "@/components/santa-hat";
import { getLook } from "@/lib/seasons.server";
import { auth } from "@/auth";
import { getStudentNav } from "@/lib/points";
import { canManageRecordings } from "@/lib/recordings.server";
import { LogOutForm } from "@/components/log-out-form";
import { CountBadge, NavDrawer, type NavLink } from "@/components/nav-drawer";
import { LanguageToggle } from "@/components/ui-language";
import { getUiLang } from "@/lib/i18n.server";
import { shellText } from "@/lib/text/shell";
import { brandInLook, BRANDS, hasIntroTour } from "@/lib/brand";
import { brandForCentreId, brandForParent, brandForStaff, staffLoginPath } from "@/lib/brand.server";
import { currentVisibleCentreIds, currentVisibleStudentsWhere, isSuperAdmin } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { ReplyChip } from "@/components/feedback-reply-badge";
import { MarkedChip } from "@/components/marked-badge";
import { NewSetsChip } from "@/components/new-sets-badge";
import { viewerBase } from "@/lib/front-door.server";
import { getTheme } from "@/lib/theme.server";
import { ThemeToggle } from "@/components/theme-toggle";
import { SIMULATIONS_ON } from "@/lib/simulations";
import { studentNavGroups, type StudentNavGroup } from "@/lib/student-nav";
import { AccountMenu, AccountSheet, StreakChip, StudentBottomTabs, StudentMenus } from "@/components/student-nav";

// Students read the bar in the language they picked; staff always in English,
// since their pages are not translated.
type ShellText = (typeof shellText)["en"];
// Under the student's centre's address (base): /yhidealacademy/dashboard...
const studentLinks = (t: ShellText, base: string): NavLink[] => [
  { href: `${base}/dashboard`, label: t.home },
  { href: `${base}/dashboard/sets`, label: t.mySets },
  { href: `${base}/dashboard/bots`, label: t.quizBots },
  { href: `${base}/dashboard/live`, label: t.liveQuizzes },
  { href: `${base}/dashboard/papers`, label: t.pastPapers },
  { href: `${base}/dashboard/catalogue`, label: t.giftExchange },
  { href: `${base}/dashboard/leaderboard`, label: t.scoreboard },
];

// The teaching half of /admin: everything a teacher and an admin both use.
const STAFF_LINKS: NavLink[] = [
  { href: "/admin/sets", label: "Sets" },
  ...(SIMULATIONS_ON ? [{ href: "/admin/simulations", label: "Simulations" }] : []),
  { href: "/admin/papers", label: "Library" },
  { href: "/admin/students", label: "Students" },
  { href: "/admin/review", label: "Review" },
  { href: "/admin/integrity", label: "Integrity" },
  { href: "/admin/live", label: "Live Quiz" },
  { href: "/admin/quests", label: "Quests" },
  { href: "/dashboard/leaderboard", label: "Scoreboard" },
];

// Spelled out rather than composed from the two lists above, because the
// admin bar has an order the admin is used to reading and it is not the
// concatenation of the other two.
const ADMIN_LINKS: NavLink[] = [
  { href: "/admin/sets", label: "Sets" },
  ...(SIMULATIONS_ON ? [{ href: "/admin/simulations", label: "Simulations" }] : []),
  { href: "/admin/papers", label: "Library" },
  { href: "/admin/students", label: "Students" },
  { href: "/admin/catalogue", label: "Gift Exchange" },
  { href: "/admin/announcements", label: "Announcements" },
  { href: "/admin/timetable", label: "Timetable" },
  { href: "/admin/review", label: "Review" },
  { href: "/admin/integrity", label: "Integrity" },
  { href: "/admin/live", label: "Live Quiz" },
  { href: "/admin/quests", label: "Quests" },
  { href: "/admin/master-data", label: "Master Data" },
  { href: "/admin/staff", label: "Staff" },
  { href: "/admin/feedback", label: "Feedback" },
  { href: "/admin/activity", label: "Activity" },
  { href: "/admin/reset", label: "Reset" },
  { href: "/dashboard/leaderboard", label: "Scoreboard" },
];

// Change every centre at once, so the super admin's alone.
const SUPER_ADMIN_HREFS = ["/admin/master-data", "/admin/activity", "/admin/reset"];

export async function Nav() {
  const session = await auth();
  if (!session) return null;

  const role = session.user.role;
  const isAdmin = role === "ADMIN";
  const isStaff = isAdmin || role === "TEACHER";
  const isParent = role === "PARENT";

  const lang = isStaff ? "en" : await getUiLang();
  const [base, theme, look] = await Promise.all([viewerBase(), getTheme(), getLook()]);
  const t = shellText[lang];

  let balance: number | null = null;
  let streak = 0;
  // A student's marked answers they have not opened yet: the red chip.
  let newMarks = 0;
  // Feedback the teacher has replied to since the student last looked: the 💬 chip.
  let newReplies = 0;
  // Sets released since the student last looked: the 📚 chip.
  let newSets = 0;
  // Sets the student has still to finish: the number on the My Sets icon.
  let unfinishedSets = 0;
  // A student's pages in their three menus; null for staff and parents,
  // who keep the plain row of links.
  let groups: StudentNavGroup[] | null = null;
  // Whether the account menus offer the intro tour again.
  let tour = false;
  // Staff and students alike see their centre's brand.
  let brand = isStaff ? await brandForStaff(session) : BRANDS.mrtan;
  let links = isAdmin
    ? (await isSuperAdmin(session))
      ? ADMIN_LINKS
      : ADMIN_LINKS.filter((l) => !SUPER_ADMIN_HREFS.includes(l.href))
    : isStaff
      ? STAFF_LINKS
      : studentLinks(t, base);
  // Staff at a centre - its admins and teachers, and the super admin - work
  // with its recordings. Beside the gift exchange for an admin; for a
  // teacher, who has no gift exchange, after the live quiz.
  if (isStaff && (await canManageRecordings(session))) {
    const after = links.findIndex((l) => l.href === (isAdmin ? "/admin/catalogue" : "/admin/live")) + 1;
    links = [...links.slice(0, after), { href: "/admin/recordings", label: "Recordings" }, ...links.slice(after)];
  }
  if (isParent) {
    // A parent only reads: their children, and (soon) the fees.
    brand = await brandForParent(session.user.id);
    links = [
      { href: "/parent", label: t.myChildren },
      { href: "/parent/fees", label: t.fees },
    ];
  } else if (!isStaff) {
    // One round trip for the marks total and everything else the bar needs.
    // The nav renders on every page, so anything extra is paid everywhere.
    const nav = await getStudentNav(session.user.id);
    balance = nav.balance.balance;
    streak = nav.checkInStreak;
    newMarks = nav.newMarks;
    newReplies = nav.newReplies;
    newSets = nav.newSets;
    unfinishedSets = nav.unfinishedSets;
    brand = await brandForCentreId(nav.centreId);
    groups = studentNavGroups(t, base, nav);
    tour = hasIntroTour(brand);
    // Feedback shows only while the admin has it switched on.
    if (nav.feedbackEnabled) {
      links = [...links, { href: `${base}/dashboard/feedback`, label: t.feedback }];
    }
    // Class recordings, for students whose centre has some and has not
    // switched them off; beside the gift exchange, since both spend points.
    if (nav.recordingsEnabled) {
      const at = links.findIndex((l) => l.href === `${base}/dashboard/catalogue`) + 1;
      links = [
        ...links.slice(0, at),
        { href: `${base}/dashboard/recordings`, label: t.recordings },
        ...links.slice(at),
      ];
    }
    // Simulations, for students who have some; after the live quizzes.
    if (nav.simulationsEnabled) {
      const at = links.findIndex((l) => l.href === `${base}/dashboard/live`) + 1;
      links = [
        ...links.slice(0, at),
        { href: `${base}/dashboard/simulations`, label: t.simulations },
        ...links.slice(at),
      ];
    }
    // Every student has a pet, so the link is always there.
    links = [...links, { href: `${base}/dashboard/pet`, label: t.myPet }];
    // The daily game, once the super admin has switched it on.
    if (nav.minigameEnabled) links = [...links, { href: `${base}/dashboard/game`, label: t.dailyGame }];
  }

  // Staff: what is waiting on a page, as a red count on its link - answers to
  // mark on Review, account requests to approve on Students. Each counts what
  // that page lists for them, so the two always agree.
  if (isStaff) {
    const visibleCentres = await currentVisibleCentreIds();
    const [toMark, toApprove] = await Promise.all([
      prisma.submission.count({
        where: { status: "PENDING", student: await currentVisibleStudentsWhere() },
      }),
      prisma.accountRequest.count({
        where: visibleCentres === null ? {} : { centreId: { in: visibleCentres } },
      }),
    ]);
    const waiting: Record<string, number> = { "/admin/review": toMark, "/admin/students": toApprove };
    links = links.map((l) => (waiting[l.href] ? { ...l, badge: waiting[l.href] } : l));
  }

  // Everyone can change their own password; on a phone it is in the menu.
  // For a parent it is also where they set their name: "My account".
  const accountLabel = isParent ? t.myAccount : t.changePassword;
  const drawerLinks = [...links, { href: `${base}/account`, label: accountLabel }];

  // The admin pages are laid out wider than the student ones, so the bar
  // matches whichever it sits above. A student's bar is a little wider than
  // their pages: with the links folded into three menus it fits one row.
  const width = isStaff ? "max-w-screen-2xl" : "max-w-5xl";

  const logOut = (
    <LogOutForm
      // Back to their own brand's front door - its admin login for staff.
      to={isStaff ? staffLoginPath(brand) : brand.signedOutHome}
      pendingText={t.loggingOut}
      buttonClassName="w-full rounded-lg border border-sky-200 px-3 py-2 text-sm font-medium text-sky-700 hover:bg-sky-50 md:w-auto md:py-1.5"
    >
      {t.logOut}
    </LogOutForm>
  );

  return (
    // Solid rather than translucent-with-blur on purpose: backdrop-filter
    // makes an element a containing block for fixed-position descendants, which
    // trapped the drawer inside this 64px bar instead of the viewport.
    <header className="sticky top-0 z-30 border-b border-sky-200 bg-white">
      <div className={`mx-auto flex ${width} items-center gap-3 px-4 py-3`}>
        {/* Phone, staff and parents: hamburger + drawer. Hidden from md up.
          Students have the bottom tabs and their avatar's sheet instead. */}
        {!groups && (
          <NavDrawer
            links={drawerLinks}
            base={base}
            userName={session.user.name ?? ""}
            balance={balance}
            brand={brandInLook(brand, look.key)}
          >
            <ThemeToggle initial={theme} label className="mb-2" />
            {logOut}
          </NavDrawer>
        )}

        <Link
          href={isStaff ? "/admin" : isParent ? "/parent" : `${base}/dashboard`}
          // On a student's phone this holds the space, so the bar stays put when a
          // chip goes from under the student's eyes.
          className={`shrink-0 leading-tight font-semibold whitespace-nowrap text-sky-950 ${groups ? "mr-auto md:mr-0" : ""}`}
        >
          {brand.name}
          <br />
          <span className="text-xs font-normal text-gray-500">
            {brand.sub[lang]}
          </span>
        </Link>

        {/* Phone, students: the Day / Night switch, so the bar stays one tidy
          row. Their points are on the home wallet card and the account sheet. */}
        {groups && newMarks > 0 && (
          <MarkedChip count={newMarks} href={`${base}/dashboard/marked`} className="md:hidden" />
        )}
        {groups && newReplies > 0 && (
          <ReplyChip
            count={newReplies}
            href={`${base}/dashboard/feedback`}
            brand={brand.key}
            className="md:hidden"
          />
        )}
        {/* A narrow phone has room for one chip, and news of their own work comes
          first; the home page banner still tells them about new sets. */}
        {groups && newSets > 0 && newMarks === 0 && newReplies === 0 && (
          <NewSetsChip
            count={newSets}
            href={`${base}/dashboard/sets/new`}
            className="md:hidden"
          />
        )}
        {balance !== null && (
          <ThemeToggle
            initial={theme}
            className={`md:hidden ${groups ? "" : "ml-auto"}`}
          />
        )}
        {/* Phone: the language switch sits at the right end of the bar. */}
        {!isStaff && <LanguageToggle className={`md:hidden ${balance === null ? "ml-auto" : ""}`} />}
        {/* Phone, students: their account behind their avatar. */}
        {groups && (
          <AccountSheet
            name={session.user.name ?? ""}
            portalName={brand.portalName[lang]}
            balance={balance ?? 0}
            accountHref={`${base}/account`}
            tour={tour}
          >
            {logOut}
          </AccountSheet>
        )}

        {/* Desktop, students: Home and two menus, then streak, points and the account circle (the "Me" menu). */}
        {groups && (
          <>
            <div className="ml-2 lg:ml-4">
              <StudentMenus homeHref={`${base}/dashboard`} groups={groups} />
            </div>
            <div className="ml-auto hidden items-center gap-2 md:flex">
              <NewSetsChip count={newSets} href={`${base}/dashboard/sets/new`} />
              <MarkedChip count={newMarks} href={`${base}/dashboard/marked`} />
              <ReplyChip count={newReplies} href={`${base}/dashboard/feedback`} brand={brand.key} />
              <StreakChip days={streak} />
              <span
                data-tour="points"
                className="relative inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-sm font-semibold whitespace-nowrap text-amber-800 ring-1 ring-amber-100"
              >
                {/* While the portal wears Christmas (lib/seasons) the coin wears a Santa hat. */}
                {look.key === "christmas" && (
                  <SantaHat id="coin-hat" className="absolute -top-4 -left-2 w-[30px] -rotate-[22deg]" />
                )}
                <span aria-hidden>🪙</span>
                {(balance ?? 0).toLocaleString()}
                <span className="sr-only">{t.points}</span>
              </span>
              <AccountMenu
                name={session.user.name ?? ""}
                group={groups.find((g) => g.key === "me")!}
                logOut={logOut}
                tour={tour}
              />
              <ThemeToggle initial={theme} />
              <LanguageToggle />
            </div>
            <StudentBottomTabs
              tabs={[
                { href: `${base}/dashboard`, page: "/dashboard", label: t.home },
                {
                  href: `${base}/dashboard/sets`,
                  page: "/dashboard/sets",
                  label: t.mySets,
                  badge: unfinishedSets,
                  badgeLabel: t.unfinishedSets(unfinishedSets),
                },
                { href: `${base}/dashboard/bots`, page: "/dashboard/bots", label: t.quizBots },
                { href: `${base}/dashboard/leaderboard`, page: "/dashboard/leaderboard", label: t.ranking },
                { href: `${base}/dashboard/pet`, page: "/dashboard/pet", label: t.myPet },
              ]}
            />
          </>
        )}

        {/* Desktop, staff and parents: the full row of links. */}
        <nav className={`ml-auto hidden flex-wrap items-center gap-x-4 gap-y-1 text-sm ${groups ? "" : "md:flex"}`}>
          {links.map((link) => (
            <Link key={link.href} href={link.href} className="inline-flex items-center gap-1 whitespace-nowrap hover:underline">
              {link.label}
              {!!link.badge && <CountBadge count={link.badge} />}
            </Link>
          ))}
          {balance !== null && (
            <span className="font-medium whitespace-nowrap text-gray-700">
              {balance.toLocaleString()} {t.points}
            </span>
          )}
          <Link href={`${base}/account`} className="text-gray-500 hover:underline" title={accountLabel}>
            {session.user.name || accountLabel}
          </Link>
          {logOut}
          <ThemeToggle initial={theme} />
          {!isStaff && <LanguageToggle />}
        </nav>
      </div>
    </header>
  );
}
