"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { chooseElement } from "@/lib/actions/study-pet";
import { ELEMENTS, type Element } from "@/lib/study-pet";
import { PETS_PER_ELEMENT } from "@/lib/pet-collection";
import { petText as t } from "@/lib/text/pet";
import { PetArt } from "@/components/pet-art";

/**
 * The five eggs. Picking one is permanent, so it takes a second, explicit tap.
 *
 * The browser holds the choice, and `picked` only dresses the page: an egg
 * tapped while the page is still loading is ticked without React hearing of
 * it, so a button that waited for `picked` could stay asleep for good.
 *
 * `next` is for any egg after the first.
 */
export function EggPicker({
  next,
}: {
  next?: { saved: number; found: Record<Element, number>; backHref: string };
}) {
  const [state, formAction, pending] = useActionState(chooseElement, {});
  const [picked, setPicked] = useState<Element | null>(null);

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-1 text-2xl font-bold text-sky-950">{next ? t.nextTitle : t.pickTitle}</h1>
      <p className="mb-6 text-sm text-gray-500">{next ? t.nextIntro(next.saved) : t.pickIntro}</p>

      <form action={formAction} className="rounded-2xl border border-sky-100 bg-white p-5 shadow-sm">
        {state.error && (
          <p className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>
        )}

        <fieldset>
          <legend className="sr-only">{t.pickTitle}</legend>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {ELEMENTS.map((element) => {
              const info = t.elements[element];
              const selected = picked === element;
              return (
                <label
                  key={element}
                  className={`flex cursor-pointer flex-col items-center rounded-2xl border-2 p-2 text-center transition-all ${
                    selected
                      ? "border-sky-400 bg-sky-50 shadow-md"
                      : "border-gray-100 hover:-translate-y-0.5 hover:border-sky-200 hover:bg-sky-50/50"
                  } has-[:checked]:border-sky-400 has-[:checked]:bg-sky-50 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-sky-400`}
                >
                  <input
                    type="radio"
                    name="element"
                    value={element}
                    required
                    // What the form goes back to after a refusal.
                    defaultChecked={selected}
                    // Not onChange: tapping an egg already ticked counts too.
                    onClick={() => setPicked(element)}
                    className="sr-only"
                  />
                  <PetArt
                    look={{ element, art: element, stage: "egg", rare: false, evolved: false, mood: "content", wearing: [] }}
                    warmth={selected ? 1 : 0}
                    className="h-24 w-24"
                  />
                  <span className="mt-1 font-semibold text-sky-950">{info.name}</span>
                  {next && (
                    <span className="text-xs text-gray-500">{t.foundOf(next.found[element], PETS_PER_ELEMENT)}</span>
                  )}
                </label>
              );
            })}
          </div>
        </fieldset>

        <div className="mt-5 flex flex-col items-center gap-1">
          <button
            type="submit"
            disabled={pending}
            className="rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 px-6 py-3 font-semibold text-white shadow transition-all hover:from-sky-500 hover:to-indigo-500 disabled:opacity-50"
          >
            {pending ? t.picking : picked ? t.pickConfirm(t.elements[picked].name) : t.pickPrompt}
          </button>
          {picked && <p className="text-xs text-gray-500">{t.pickWarning}</p>}
        </div>
      </form>
      {next && (
        <Link href={next.backHref} className="mt-4 inline-block text-sm font-medium text-sky-700 hover:underline">
          ← {t.back}
        </Link>
      )}
    </div>
  );
}
