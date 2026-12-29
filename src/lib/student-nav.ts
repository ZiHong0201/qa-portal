import { SIMULATIONS_ON } from "@/lib/simulations";
import { shellText } from "@/lib/text/shell";

// The student's pages, grouped the way the desktop bar's menus and the phone
// home's tile grid show them. One list, so the two never disagree about what
// a student can reach. Plain data: built on the server, handed to the client
// menus as props.

type ShellText = (typeof shellText)["en"];

/** The colour a tile's icon sits on: one per kind of page, the same on desktop and phone. */
export type NavTone = "learn" | "explore" | "reward" | "compete" | "me";

export type StudentNavItem = {
  href: string;
  /** The page without the centre's address ("/dashboard/sets"): picks the icon. */
  page: string;
  label: string;
  /** One short line under the label in the desktop menu. */
  hint: string;
  tone: NavTone;
  /** A red circle with this number on the icon; none at 0. */
  badge?: number;
  /** The badge in words, for a screen reader. */
  badgeLabel?: string;
};

export type StudentNavGroup = { key: "learn" | "rewards" | "pet" | "me"; label: string; items: StudentNavItem[] };

export function studentNavGroups(
  t: ShellText,
  base: string,
  flags: { feedbackEnabled: boolean; recordingsEnabled: boolean; minigameEnabled: boolean; unfinishedSets: number }
): StudentNavGroup[] {
  const item = (page: string, label: string, hint: string, tone: NavTone): StudentNavItem => ({
    href: `${base}${page}`,
    page,
    label,
    hint,
    tone,
  });
  return [
    {
      key: "learn",
      label: t.learn,
      items: [
        {
          ...item("/dashboard/sets", t.mySets, t.hintSets, "learn"),
          badge: flags.unfinishedSets,
          badgeLabel: t.unfinishedSets(flags.unfinishedSets),
        },
        item("/dashboard/bots", t.quizBots, t.hintBots, "learn"),
        item("/dashboard/live", t.liveQuizzes, t.hintLive, "compete"),
        ...(SIMULATIONS_ON ? [item("/dashboard/simulations", t.simulations, t.hintSimulations, "explore")] : []),
        item("/dashboard/papers", t.pastPapers, t.hintLibrary, "explore"),
      ],
    },
    {
      key: "rewards",
      label: t.rewards,
      items: [
        item("/dashboard/catalogue", t.giftExchange, t.hintGifts, "reward"),
        ...(flags.recordingsEnabled ? [item("/dashboard/recordings", t.recordings, t.hintRecordings, "reward")] : []),
        item("/dashboard/leaderboard", t.scoreboard, t.hintScoreboard, "compete"),
        ...(flags.minigameEnabled ? [item("/dashboard/game", t.dailyGame, t.hintGame, "reward")] : []),
      ],
    },
    // One page, so the bar shows it as a tab of its own rather than a menu.
    { key: "pet", label: t.myPet, items: [item("/dashboard/pet", t.myPet, t.hintPet, "me")] },
    {
      key: "me",
      label: t.me,
      items: [
        ...(flags.feedbackEnabled ? [item("/dashboard/feedback", t.feedback, t.hintFeedback, "me")] : []),
        item("/account", t.changePassword, t.hintAccount, "me"),
      ],
    },
  ];
}

/** Whether a link is for the page being shown (or one under it, except home). */
export function isCurrentPage(pathname: string, href: string, page: string): boolean {
  return pathname === href || (page !== "/dashboard" && pathname.startsWith(`${href}/`));
}
