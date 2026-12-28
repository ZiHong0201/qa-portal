"use client";

import Link from "next/link";
import { useActionState } from "react";
import { evolvePet } from "@/lib/actions/study-pet";
import { HATCH_GROWTH, type PetLook } from "@/lib/study-pet";
import { petText as t } from "@/lib/text/pet";
import { PetArt } from "@/components/pet-art";
import { HatchForm } from "./hatch-form";

/**
 * The egg or pet that is growing now, and its next step: hatch, evolve, or
 * make way for another egg. The one in the room may be a different pet.
 */
export function GrowingCard({
  look,
  name,
  growth,
  evolveAt,
  canEvolve,
  nextHref,
}: {
  look: PetLook;
  name: string;
  growth: number;
  evolveAt: number;
  /** False while its evolved picture is still being drawn. */
  canEvolve: boolean;
  nextHref: string;
}) {
  const [state, evolve, pending] = useActionState(evolvePet, {});
  const egg = look.stage === "egg";
  const goal = egg ? HATCH_GROWTH : evolveAt;
  const ready = growth >= goal;
  const element = t.elements[look.element].name;

  return (
    <section className="rounded-2xl border border-sky-100 bg-white p-5 shadow-sm">
      <div className="flex items-center gap-4">
        <PetArt look={look} warmth={egg ? growth / HATCH_GROWTH : 0} className="h-20 w-20 shrink-0" />
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold break-words text-sky-950">
            {look.evolved ? t.hasEvolved(name) : egg ? t.eggTitle(element) : t.growingUp(name)}
          </h2>
          <p className="text-sm text-gray-500">
            {look.evolved
              ? t.savedForNext(growth)
              : egg
                ? ready
                  ? t.eggReady
                  : t.eggToHatch(goal - growth)
                : ready
                  ? canEvolve
                    ? t.readyToEvolve
                    : t.evolveSoon
                  : t.toEvolve(goal - growth)}
          </p>
          {!look.evolved && (
            <div
              className="mt-2 h-3 overflow-hidden rounded-full bg-sky-100"
              role="progressbar"
              aria-label={t.growth}
              aria-valuenow={Math.min(growth, goal)}
              aria-valuemin={0}
              aria-valuemax={goal}
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-sky-500 to-indigo-500"
                style={{ width: `${Math.min(100, (growth / goal) * 100)}%` }}
              />
            </div>
          )}
        </div>
      </div>
      {egg && ready && <HatchForm />}
      {!egg && !look.evolved && ready && canEvolve && (
        <form action={evolve} className="mt-4">
          <button
            type="submit"
            disabled={pending}
            className="w-full rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-4 py-2.5 font-semibold text-[#461901] shadow hover:from-amber-400 hover:to-orange-400 disabled:opacity-50"
          >
            {pending ? t.evolving : t.evolve}
          </button>
        </form>
      )}
      {state.error && <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
      {look.evolved && (
        <Link
          href={nextHref}
          className="mt-4 block rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 px-4 py-2.5 text-center font-semibold text-white shadow hover:from-sky-500 hover:to-indigo-500"
        >
          {t.pickNext}
        </Link>
      )}
    </section>
  );
}
