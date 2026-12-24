"use client";

import { useActionState } from "react";
import { updatePetCollection } from "@/lib/actions/pet-collection";
import { MAX_EVOLVE_AT, MIN_EVOLVE_AT, PETS_IN_ALL, canEvolveInto, isDrawn, type PetCollection } from "@/lib/pet-collection";
import { SPECIES, type Species } from "@/lib/study-pet";

const ALL = Object.keys(SPECIES) as Species[];
const DRAWN = ALL.filter(isDrawn).length;
const EVOLVED = ALL.filter(canEvolveInto).length;

/** Collecting pets: the switch, and how many right answers it takes to evolve. */
export function PetCollectionForm({ collection }: { collection: PetCollection }) {
  const [state, save, pending] = useActionState(updatePetCollection, {});
  return (
    <details className="mb-6 rounded-lg border border-gray-200 bg-white p-4">
      <summary className="cursor-pointer text-sm font-medium text-gray-800">
        Collectible pets: {collection.on ? "on" : "off"}
        <span className="mt-1 block text-xs font-normal text-gray-500">
          {collection.on
            ? `Pets evolve at ${collection.evolveAt} right answers, then the student raises another.`
            : "Students see nothing about evolving or collecting until this is on."}{" "}
          Pictures ready: {DRAWN} of {PETS_IN_ALL} pets, {EVOLVED} of {PETS_IN_ALL} evolved forms.
        </span>
      </summary>
      <form action={save} className="mt-4 flex flex-col gap-3 text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" name="on" defaultChecked={collection.on} />
          Let students evolve and collect pets, at every centre
        </label>
        <label className="flex flex-wrap items-center gap-2">
          Right answers to evolve
          <input
            type="number"
            name="evolveAt"
            min={MIN_EVOLVE_AT}
            max={MAX_EVOLVE_AT}
            required
            defaultValue={collection.evolveAt}
            className="w-24 rounded-md border border-gray-300 px-2 py-1"
          />
        </label>
        <p className="text-xs text-gray-500">
          At most 30 a day count. Switching off keeps every pet students have. Pets without a picture yet show as
          &ldquo;Coming soon&rdquo; and never come out of an egg.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={pending}
            className="rounded-md bg-sky-600 px-3 py-1.5 text-sm text-white hover:bg-sky-700 disabled:opacity-50"
          >
            {pending ? "Saving…" : "Save"}
          </button>
          {state.error && <p className="text-xs text-rose-700">{state.error}</p>}
          {state.success && <p className="text-xs text-green-700">{state.success}</p>}
        </div>
      </form>
    </details>
  );
}
