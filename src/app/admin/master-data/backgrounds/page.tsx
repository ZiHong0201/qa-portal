import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { isSuperAdmin } from "@/lib/permissions";
import { SubmitButton } from "@/components/submit-button";
import { FestiveStyles } from "@/components/festive/scatter";
import { followCalendar } from "@/lib/actions/backgrounds";
import { dayKey } from "@/lib/check-in";
import { DESIGNS, FESTIVALS, calendarLook, daysFor, designName, lookToday, stateOf } from "@/lib/seasons";
import { readLookSettings } from "@/lib/seasons.server";
import { MasterDataTabs } from "../tabs";
import { DesignCard } from "./design-card";
import { showDay } from "./show-day";

export default async function BackgroundsPage() {
  // Checked here as well as in the layout, as on the General tab.
  if (!(await isSuperAdmin(await auth()))) redirect("/admin");
  const settings = await readLookSettings();
  const today = dayKey();
  const look = lookToday(settings, today);
  const next = FESTIVALS.filter((f) => stateOf(f, settings, today) === "next")
    .map((f) => ({ f, days: daysFor(f, settings, today)! }))
    .sort((a, b) => a.days.from.localeCompare(b.days.from))[0];
  const running = FESTIVALS.find((f) => f === look.key);
  const until = !settings.pick && running ? daysFor(running, settings, today)?.until : null;

  return (
    <div>
      <FestiveStyles />
      <MasterDataTabs current="Backgrounds" />

      <div
        className={`mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4 ${
          settings.pick ? "border-amber-300 bg-amber-50" : "border-gray-200 bg-white"
        }`}
      >
        <div>
          <p className="text-sm text-gray-800">
            Showing now: <span className="font-semibold">{designName(look.key, settings)}</span>
            {until && <span className="text-gray-500"> until {showDay(until)}</span>}
          </p>
          <p className="mt-1 text-xs text-gray-500">
            {settings.pick
              ? `You put this up by hand, so it stays until you go back to the calendar, which has ${designName(calendarLook(settings, today), settings)} today.`
              : next
                ? `Following the calendar. Next: ${designName(next.f, settings)}, from ${showDay(next.days.from)}.`
                : "Following the calendar. No festival is waiting."}
          </p>
        </div>
        {settings.pick && (
          <form action={followCalendar}>
            <SubmitButton
              pendingText="Saving…"
              className="rounded-md bg-sky-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-sky-700"
            >
              Back to the calendar
            </SubmitButton>
          </form>
        )}
      </div>

      <p className="mb-4 max-w-3xl text-sm text-gray-500">
        Shown behind students&apos; pages and on both login pages, at every centre. Pages where students answer
        questions, play or watch a recording stay plain. A change shows the next time a student opens a page.
      </p>

      <div className="grid grid-cols-1 items-start gap-5 md:grid-cols-2 xl:grid-cols-3">
        {DESIGNS.map((design) => (
          <DesignCard
            key={design}
            design={design}
            name={designName(design, settings)}
            settings={settings.designs[design]}
            normal={settings.normal}
            ownName={settings.ownName}
            days={design === "everyday" ? null : daysFor(design, settings, today)}
            state={design === "everyday" ? null : stateOf(design, settings, today)}
            showing={look.key === design || (design === "everyday" && look.key === "plain")}
            today={today}
          />
        ))}
      </div>
    </div>
  );
}
