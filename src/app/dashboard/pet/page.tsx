import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { dayKey } from "@/lib/check-in";
import { getPetRow } from "@/lib/study-pet.server";
import { getStudentNav } from "@/lib/points";
import { getPetCollectionOn, getPetPricing, getPetThings } from "@/lib/pet-house.server";
import { PET_ITEMS, SNACKS_A_DAY, petPrice, type PetItem, type PetPrice } from "@/lib/pet-house";
import {
  DAILY_GOAL,
  DAILY_GROWTH_CAP,
  HATCH_GROWTH,
  countToday,
  currentStreak,
  lookOf,
  statusOf,
} from "@/lib/study-pet";
import { petText as t } from "@/lib/text/pet";
import { PetArt } from "@/components/pet-art";
import { PetHouse } from "./pet-house";
import { EggPicker } from "./egg-picker";
import { HatchForm } from "./hatch-form";
import { RulesScroll } from "./rules-scroll";
import { viewerBase } from "@/lib/front-door.server";

// How long after hatching the pet page still plays the hatching animation -
// long enough to survive the page re-rendering after the form, short enough
// that it is not replayed on a later visit.
const JUST_HATCHED_MS = 60_000;

function hatchedRecently(hatchedAt: Date | null): boolean {
  return !!hatchedAt && Date.now() - hatchedAt.getTime() < JUST_HATCHED_MS;
}

export default async function PetPage() {
  const session = await auth();
  if (session?.user.role !== "STUDENT") redirect("/dashboard");
  const base = await viewerBase();

  const today = dayKey();
  const row = await getPetRow(session.user.id);
  const look = row ? lookOf(row, today) : null;

  // No egg picked yet. Any answers already given are on the row and will
  // count the moment they pick.
  if (!row || !look) return <EggPicker />;

  if (look.stage === "egg") {
    const toHatch = Math.max(0, HATCH_GROWTH - row.growth);
    const elementName = t.elements[look.element].name;
    const collecting = await getPetCollectionOn();
    return (
      <div className="mx-auto max-w-lg">
        <h1 className="mb-6 text-2xl font-bold text-sky-950">{t.eggTitle(elementName)}</h1>
        <div className="rounded-2xl border border-sky-100 bg-gradient-to-b from-sky-50 to-white p-6 text-center shadow-sm relative">
          {collecting && <RulesScroll className="absolute top-3 right-3 z-10" />}
          <PetArt
            look={look}
            warmth={row.growth / HATCH_GROWTH}
            className="mx-auto h-52 w-52"
            title={t.eggTitle(elementName)}
          />
          {toHatch > 0 ? (
            <>
              <p className="mt-4 font-medium text-sky-950">{t.eggToHatch(toHatch)}</p>
              <p className="mt-1 text-sm text-gray-500">{t.eggHow}</p>
              <ProgressBar fraction={row.growth / HATCH_GROWTH} />
              <Link
                href={`${base}/dashboard/sets`}
                className="mt-5 inline-block rounded-xl bg-sky-600 px-5 py-2.5 font-semibold text-white hover:bg-sky-700"
              >
                {t.practise}
              </Link>
            </>
          ) : (
            <>
              <p className="mt-4 font-medium text-sky-950">{t.eggReady}</p>
              <HatchForm />
            </>
          )}
        </div>
      </div>
    );
  }

  const [nav, pricing, things, collecting] = await Promise.all([
    getStudentNav(session.user.id),
    getPetPricing(),
    getPetThings(session.user.id),
    getPetCollectionOn(),
  ]);
  // Only what is on sale: an unreleased item never reaches the browser.
  const prices: Partial<Record<PetItem, PetPrice>> = {};
  for (const item of PET_ITEMS) {
    const price = petPrice(pricing, item, today);
    if (price) prices[item] = price;
  }
  const name = row.name ?? "";
  const todayCount = countToday(row, today);
  const streak = currentStreak(row, today);
  const justHatched = hatchedRecently(row.hatchedAt);

  return (
    <div className="mx-auto flex max-w-lg flex-col gap-4 md:max-w-none">
      <PetHouse
        look={look}
        name={name}
        balance={nav.balance.balance}
        prices={prices}
        owned={things.owned}
        snacksLeft={things.snacksLeft}
        status={statusOf(row, today, SNACKS_A_DAY - things.snacksLeft)}
        justHatched={justHatched}
        rules={collecting ? t.rules.progress(name, row.growth) : null}
      >
        <section className="grid grid-cols-2 gap-4">
          <div className="rounded-2xl border border-sky-100 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-semibold text-gray-500">{t.todayGoal}</h2>
            <p className="mt-1 text-xl font-bold text-sky-950">
              {todayCount >= DAILY_GOAL ? t.goalDone : t.todayOf(todayCount, DAILY_GOAL)}
            </p>
            <div className="mt-2 flex gap-1.5" aria-hidden>
              {Array.from({ length: DAILY_GOAL }, (_, i) => (
                <span
                  key={i}
                  className={`h-2 flex-1 rounded-full ${i < todayCount ? "bg-emerald-500" : "bg-gray-200"}`}
                />
              ))}
            </div>
          </div>
          <div className="rounded-2xl border border-sky-100 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-semibold text-gray-500">{t.streak}</h2>
            <p className="mt-1 text-xl font-bold text-sky-950">
              {streak > 0 && "🔥 "}
              {t.streakDays(streak)}
            </p>
          </div>
          <div className="col-span-2 flex items-baseline justify-between gap-3 rounded-2xl border border-sky-100 bg-white px-5 py-4 shadow-sm">
            <h2 className="text-sm font-semibold text-gray-500">{t.growth}</h2>
            <p className="font-bold text-sky-950">{t.growthTotal(row.growth)}</p>
          </div>
        </section>
      </PetHouse>

      {todayCount >= DAILY_GROWTH_CAP && (
        <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">{t.capReached}</p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <p className="max-w-xs text-xs text-gray-500">{t.howItWorks}</p>
        <Link
          href={`${base}/dashboard/sets`}
          className="rounded-xl bg-sky-600 px-5 py-2.5 font-semibold text-white hover:bg-sky-700"
        >
          {t.practise}
        </Link>
      </div>
    </div>
  );
}

function ProgressBar({ fraction }: { fraction: number }) {
  const pct = Math.round(Math.min(1, Math.max(0, fraction)) * 100);
  return (
    <div className="mt-3 h-3 overflow-hidden rounded-full bg-sky-100" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full bg-gradient-to-r from-sky-500 to-indigo-500" style={{ width: `${pct}%` }} />
    </div>
  );
}
