"use client";

import { PETS_IN_ALL, isDrawn, speciesOf, type OwnedPet } from "@/lib/pet-collection";
import { ELEMENTS, SPECIES, type PetLook, type Species } from "@/lib/study-pet";
import { petText as t } from "@/lib/text/pet";
import { PetArt } from "@/components/pet-art";

/** Every animal there is: the ones the student has, and a shadow for the rest. */
export function MyPets({
  pets,
  disabled,
  onShow,
}: {
  pets: OwnedPet[];
  disabled: boolean;
  onShow: (id: string | null) => void;
}) {
  const found = new Set(pets.map((p) => p.species)).size;
  const look = (species: Species, pet?: OwnedPet): PetLook => ({
    element: SPECIES[species].element,
    art: SPECIES[species].art,
    stage: "pet",
    rare: !!pet?.rare,
    evolved: !!pet?.evolved,
    mood: "content",
    wearing: [],
  });
  return (
    <>
      <p className="mt-3 text-sm text-gray-500">{t.petsFound(found, PETS_IN_ALL)}</p>
      {ELEMENTS.map((element) => (
        <section key={element} className="mt-4">
          <h2 className="font-semibold text-sky-950">{t.elements[element].name}</h2>
          <ul className="mt-2 grid grid-cols-3 gap-2 sm:gap-3">
            {speciesOf(element).flatMap((species) => {
              const mine = pets.filter((p) => p.species === species);
              if (mine.length === 0) {
                return [
                  <li key={species} className="flex flex-col items-center rounded-xl border border-dashed border-gray-200 p-2 text-center">
                    {isDrawn(species) ? (
                      <PetArt look={look(species)} still className="h-20 w-20 opacity-25 brightness-0 dark:invert" title={t.notFound} />
                    ) : (
                      <span aria-hidden className="flex h-20 w-20 items-center justify-center text-3xl font-bold text-gray-300">?</span>
                    )}
                    <span className="mt-1 text-xs text-gray-500">{isDrawn(species) ? t.notFound : t.comingSoon}</span>
                  </li>,
                ];
              }
              return mine.map((pet) => (
                <li
                  key={pet.id ?? "growing"}
                  className={`flex flex-col items-center rounded-xl border p-2 text-center ${pet.shown ? "border-sky-400 bg-sky-50" : "border-sky-100"}`}
                >
                  <PetArt look={look(species, pet)} still className="h-20 w-20" />
                  <span className="mt-1 w-full text-sm font-semibold break-words text-sky-950">{pet.name}</span>
                  <span className="text-xs text-gray-500">
                    {t.species[species]}
                    {pet.rare && ` · ${t.rare}`}
                  </span>
                  <button
                    type="button"
                    disabled={disabled || pet.shown}
                    aria-label={pet.shown ? undefined : t.showPet(pet.name)}
                    onClick={() => onShow(pet.id)}
                    className="mt-2 w-full rounded-lg border border-sky-200 bg-white px-2 py-1.5 text-sm font-semibold text-sky-700 hover:bg-sky-50 disabled:border-transparent disabled:bg-transparent disabled:text-gray-500"
                  >
                    {pet.shown ? t.showing : t.show}
                  </button>
                </li>
              ));
            })}
          </ul>
        </section>
      ))}
    </>
  );
}
