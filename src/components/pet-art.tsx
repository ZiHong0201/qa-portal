import { wearsHat, type Clothing, type Food } from "@/lib/pet-house";
import type { Mood, PetLook } from "@/lib/study-pet";

/** Sad is only ever a reaction to a wrong answer, never how a pet is doing. */
export type PetExpression = Mood | "sad";

// The four faces that are drawn, and which mood shows which.
const FACE: Record<PetExpression, "content" | "happy" | "sad" | "tired"> = {
  happy: "happy",
  back: "happy",
  content: "content",
  waiting: "content",
  asleep: "tired",
  sad: "sad",
};

type Dressed = Pick<PetLook, "element" | "art" | "rare" | "evolved" | "wearing">;

/** Under a hat, a young pet's flame, leaf or moon sits higher so it still shows. */
const petFile = ({ art, rare, evolved, wearing }: Dressed) =>
  `${art}${evolved ? "-evolved" : ""}${rare ? "-rare" : ""}${wearsHat(wearing) && !evolved ? "-hat" : ""}`;

/**
 * The clothes, each a see-through picture the size of the whole pet, so every
 * item fits every pet.
 */
function Clothes({ look, className }: { look: Dressed; className: string }) {
  return look.wearing.map((item: Clothing) => {
    // Dark frames vanish on the indigo bunny, so it has gold ones.
    const file = item === "glasses" && look.element === "gravity" && !look.rare ? "glasses-gravity" : item;
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img key={item} src={`/pet/clothes/${file}.png`} alt="" aria-hidden draggable={false} className={`absolute max-w-none ${className}`} />
    );
  });
}

/**
 * The student's pet: a pixel-art egg, or the pet that hatched from it.
 *
 * The pictures in public/pet are written by design/export-to-portal.mjs, with
 * every source pixel drawn as an 8px block so the browser can shrink them to
 * any size here without dropping pixels.
 */
export function PetArt({
  look,
  face = false,
  warmth = 0,
  still = false,
  className = "",
  title,
}: {
  look: Omit<PetLook, "mood"> & { mood: PetExpression };
  /** Crop to the head, for anything drawn below about 64px. */
  face?: boolean;
  /** Egg only: 0 to 1, how close it is to hatching. It wobbles at 1. */
  warmth?: number;
  /** No idle animation - for places that already animate the whole picture. */
  still?: boolean;
  className?: string;
  /** Read out to screen readers. Omitted, the drawing is decorative. */
  title?: string;
}) {
  const egg = look.stage === "egg";
  const pet = `${petFile(look)}-${FACE[look.mood]}`;
  const src = egg
    ? face
      ? `/pet/faces/${look.element}-egg.png`
      : `/pet/eggs/${look.element}.png`
    : `/pet/${face ? "faces" : "pets"}/${pet}.png`;
  const idle = still ? "" : egg && warmth >= 1 ? "pet-wobble" : egg ? "pet-bob-slow" : "pet-bob";
  return (
    <span className={`relative block ${className}`}>
      <span className={`relative block h-full w-full ${face && look.wearing.length > 0 ? "overflow-hidden" : ""} ${idle}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={title ?? ""}
          aria-hidden={title ? undefined : true}
          draggable={false}
          className="h-full w-full object-contain"
        />
        {/* The face pictures are a 40-pixel square cut from the 64-pixel pet, 12
            in and 6 down, so there the clothes are blown up and shifted to match. */}
        {!egg && <Clothes look={look} className={face ? "-top-[15%] -left-[30%] h-[160%] w-[160%]" : "inset-0 h-full w-full"} />}
        {/* A rare pet glints: a band of light crossing it, cut to its outline. */}
        {look.rare && !egg && !face && !still && (
          <span
            aria-hidden
            className="pet-shine absolute inset-0"
            style={{ maskImage: `url(${src})`, WebkitMaskImage: `url(${src})` }}
          >
            <span className="pet-shine-band" />
          </span>
        )}
      </span>
    </span>
  );
}

/**
 * The pet finishing a food in four bites, once. The pet and the food are two
 * pictures of nine frames side by side - bite and chew four times, then all
 * gone - which .pet-eat steps along together, with the clothes in between.
 */
export function EatingPet({ look, food, className = "" }: { look: Dressed; food: Food; className?: string }) {
  const strip = "pet-eat absolute inset-0 h-full w-[900%] max-w-none";
  return (
    <span className={`relative block overflow-hidden ${className}`} aria-hidden>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/pet/eating/${petFile(look)}.png`} alt="" className={strip} />
      <Clothes look={look} className="inset-0 h-full w-full" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/pet/eating/${look.art}${look.rare ? "-rare" : ""}-${food}.png`} alt="" className={strip} />
    </span>
  );
}
