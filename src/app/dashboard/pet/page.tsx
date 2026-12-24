import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { dayKey } from "@/lib/check-in";
import { getPetRow } from "@/lib/study-pet.server";
import { getStudentNav } from "@/lib/points";
import { getPetCollection, getPetPricing, getPetThings } from "@/lib/pet-house.server";
import { PET_ITEMS, SNACKS_A_DAY, petPrice, type PetItem, type PetPrice } from "@/lib/pet-house";
import {
  DAILY_GOAL,
  DAILY_GROWTH_CAP,
  ELEMENTS,
  HATCH_GROWTH,
  SPECIES,
  countToday,
  currentStreak,
  isSpecies,
  lookOf,
  shownLookOf,
  speciesOfRow,
  statusOf,
  type Element,
} from "@/lib/study-pet";
import { canEvolveInto, type OwnedPet } from "@/lib/pet-collection";
import { petText as t } from "@/lib/text/pet";
import { PetArt } from "@/components/pet-art";
import { PetHouse } from "./pet-house";
import { EggPicker } from "./egg-picker";
import { HatchForm } from "./hatch-form";
import { RulesScroll } from "./rules-scroll";
import { GrowingCard } from "./growing-card";
import { viewerBase } from "@/lib/front-door.server";

// How long after hatching or evolving the pet page still plays the animation -
// long enough to survive the page re-rendering after the form, short enough
// that it is not replayed on a later visit.
const JUST_NOW_MS = 60_000;

function justNow(at: Date | null): boolean {
  return !!at && Date.now() - at.getTime() < JUST_NOW_MS;
}

export default async function PetPage({ searchParams }: { searchParams: Promise<{ egg?: string }> }) {
  const session = await auth();
  if (session?.user.role !== "STUDENT") redirect("/dashboard");
  const base = await viewerBase();

  const today = dayKey();
  const [row, { on: collecting, evolveAt }, { egg }] = await Promise.all([
    getPetRow(session.user.id),
    getPetCollection(),
    searchParams,
  ]);
  // The one growing. The one in the room can be another, from the collection.
  const growing = row ? lookOf(row, today) : null;

  // No egg picked yet. Any answers already given are on the row and will
  // count the moment they pick.
  if (!row || !growing) return <EggPicker />;

  const shown = row.collected.find((p) => p.id === row.shownId) ?? null;
  const species = speciesOfRow(row)!;
  const pets: OwnedPet[] = row.collected.flatMap((p) =>
    isSpecies(p.species) ? [{ ...p, species: p.species, evolved: true, shown: p.id === shown?.id }] : []
  );
  if (row.name) {
    pets.push({ id: null, species, name: row.name, rare: row.rare, evolved: growing.evolved, shown: !shown });
  }

  if (egg === "next" && collecting && growing.evolved) {
    const have = [...new Set(pets.map((p) => p.species))];
    const found = Object.fromEntries(
      ELEMENTS.map((e) => [e, have.filter((s) => SPECIES[s].element === e).length])
    ) as Record<Element, number>;
    return <EggPicker next={{ saved: row.growth, found, backHref: `${base}/dashboard/pet` }} />;
  }

  const look = shownLookOf(row, shown, today) ?? growing;
  // A first egg has the page to itself; a later one grows beside the pets they have.
  if (look.stage === "egg") {
    const toHatch = Math.max(0, HATCH_GROWTH - row.growth);
    const elementName = t.elements[look.element].name;
    return (
      <div className="mx-auto max-w-lg">
        <h1 className="mb-6 text-2xl font-bold text-sky-950">{t.eggTitle(elementName)}</h1>
        <div className="rounded-2xl border border-sky-100 bg-gradient-to-b from-sky-50 to-white p-6 text-center shadow-sm relative">
          {collecting && <RulesScroll evolveAt={evolveAt} className="absolute top-3 right-3 z-10" />}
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

  const [nav, pricing, things] = await Promise.all([
    getStudentNav(session.user.id),
    getPetPricing(),
    getPetThings(session.user.id),
  ]);
  // Only what is on sale: an unreleased item never reaches the browser.
  const prices: Partial<Record<PetItem, PetPrice>> = {};
  for (const item of PET_ITEMS) {
    const price = petPrice(pricing, item, today);
    if (price) prices[item] = price;
  }
  const name = shown?.name ?? row.name ?? "";
  const todayCount = countToday(row, today);
  const streak = currentStreak(row, today);

  // With collecting off, a pet that has hatched has nothing left to grow into.
  const showGrowing = collecting || growing.stage === "egg";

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
        justHatched={!shown && justNow(row.hatchedAt)}
        justEvolved={!shown && justNow(row.evolvedAt)}
        evolveAt={collecting ? evolveAt : null}
        rules={row.name && !growing.evolved ? t.rules.progress(row.name, row.growth, evolveAt) : undefined}
        pets={pets}
      >
        <section className="grid grid-cols-2 gap-4">
          {showGrowing && (
            <div className="col-span-2">
              <GrowingCard
                look={growing}
                name={row.name ?? ""}
                growth={row.growth}
                evolveAt={evolveAt}
                canEvolve={canEvolveInto(species)}
                nextHref={`${base}/dashboard/pet?egg=next`}
              />
            </div>
          )}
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
          {!showGrowing && (
            <div className="col-span-2 flex items-baseline justify-between gap-3 rounded-2xl border border-sky-100 bg-white px-5 py-4 shadow-sm">
              <h2 className="text-sm font-semibold text-gray-500">{t.growth}</h2>
              <p className="font-bold text-sky-950">{t.growthTotal(row.growth)}</p>
            </div>
          )}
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
