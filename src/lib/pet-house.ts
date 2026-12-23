// The Pet House: what can be bought for a pet, where it goes, and what it
// costs. No Prisma, so client components can import it. Queries live in
// pet-house.server.ts.

/** Eaten on the spot: bought again each time. */
export const FOODS = ["cookie", "watermelon", "croissant", "satay", "ais-kacang", "nasi-lemak"] as const;
export type Food = (typeof FOODS)[number];

/** Kept for good. In the order they are drawn, so a hat goes over everything. */
export const CLOTHES = ["backpack", "labcoat", "cape", "xmasshirt", "scarf", "glasses", "gradcap", "santahat"] as const;
export type Clothing = (typeof CLOTHES)[number];

/** Kept for good. In the order they are drawn, back of the room to the front. */
export const FURNITURE = [
  "lights",
  "picture",
  "bookshelf",
  "lamp",
  "desk",
  "rug",
  "bed",
  "plant",
  "beanbag",
] as const;
export type Furniture = (typeof FURNITURE)[number];

/** Paid for each time, with nothing to eat or keep: a new name for the pet. */
export const SERVICES = ["rename"] as const;
export type Service = (typeof SERVICES)[number];

export type PetItem = Food | Clothing | Furniture | Service;
export const PET_ITEMS: readonly PetItem[] = [...FOODS, ...CLOTHES, ...FURNITURE, ...SERVICES];

const isIn = <T extends string>(list: readonly T[], v: unknown): v is T =>
  (list as readonly unknown[]).includes(v);
export const isPetItem = (v: unknown): v is PetItem => isIn(PET_ITEMS, v);
export const isFood = (v: unknown): v is Food => isIn(FOODS, v);
export const isClothing = (v: unknown): v is Clothing => isIn(CLOTHES, v);
export const isFurniture = (v: unknown): v is Furniture => isIn(FURNITURE, v);

/** How the clothes are sorted, in the shop and on the Master data page. */
export const CLOTHES_KINDS = ["hats", "tops", "pants", "accessories"] as const;
export type ClothesKind = (typeof CLOTHES_KINDS)[number];

const KIND: Record<Clothing, ClothesKind> = {
  gradcap: "hats",
  santahat: "hats",
  labcoat: "tops",
  cape: "tops",
  xmasshirt: "tops",
  scarf: "accessories",
  glasses: "accessories",
  backpack: "accessories",
};

/** These clothes by kind, leaving out any kind with none of them. */
export const byKind = (clothes: readonly Clothing[]) =>
  CLOTHES_KINDS.map((kind) => ({ kind, items: clothes.filter((c) => KIND[c] === kind) })).filter((g) => g.items.length > 0);

// One thing to a part of the body, so putting on a cape takes the lab coat off.
const WORN_ON: Record<Clothing, "back" | "neck" | "face" | "head"> = {
  backpack: "back",
  labcoat: "back",
  cape: "back",
  xmasshirt: "back",
  scarf: "neck",
  glasses: "face",
  gradcap: "head",
  santahat: "head",
};

export const wearsHat = (wearing: readonly Clothing[]) => wearing.some((c) => WORN_ON[c] === "head");

/** The other clothes that have to come off for this one to go on. */
export function swapsWith(item: PetItem): Clothing[] {
  if (!isClothing(item)) return [];
  return CLOTHES.filter((c) => c !== item && WORN_ON[c] === WORN_ON[item]);
}

// The room is drawn 192 pixels by 128, at the same scale as the 64-pixel pets.
export const ROOM = { width: 192, height: 128 };
export const PET_PLACE = { x: 60, y: 58, w: 64, h: 64 };

/** Where each piece stands. Fixed, so the room looks right with any of them. */
export const PLACES: Record<Furniture, { x: number; y: number; w: number; h: number }> = {
  lights: { x: 0, y: 0, w: 192, h: 16 },
  picture: { x: 128, y: 12, w: 24, h: 20 },
  bookshelf: { x: 5, y: 26, w: 35, h: 59 },
  lamp: { x: 44, y: 30, w: 19, h: 55 },
  desk: { x: 134, y: 34, w: 56, h: 56 },
  rug: { x: 54, y: 101, w: 84, h: 24 },
  bed: { x: 2, y: 75, w: 54, h: 50 },
  plant: { x: 156, y: 81, w: 34, h: 45 },
  beanbag: { x: 121, y: 86, w: 40, h: 40 },
};

// Snacks a pet will take in a day. Points spent on them are gone, so this
// keeps one bored evening from emptying a student's balance.
export const SNACKS_A_DAY = 3;

// ---------------------------------------------------------------------------
// What is on sale, and for how much. The super admin decides on the Master data
// page; it is stored as one JSON value in PortalSetting.
//
// Food, clothes and furniture start unreleased: releasing late costs nobody
// anything, while one sold by accident or at the wrong price has already taken
// a student's points.
// Releasing is only about buying. What a student owns stays theirs to use,
// whatever happens to the item afterwards.
//
// The prices below stand until they are changed. They are pitched at a student
// earning a few hundred points a week in each subject.
// ---------------------------------------------------------------------------

export const PET_ITEMS_KEY = "petItems";
export const MAX_PET_PRICE = 100_000;
export const MAX_PET_DISCOUNT = 100;

export const DEFAULT_PRICES: Record<PetItem, number> = {
  cookie: 20,
  watermelon: 20,
  croissant: 30,
  satay: 40,
  "ais-kacang": 50,
  "nasi-lemak": 60,
  scarf: 200,
  glasses: 250,
  backpack: 350,
  cape: 500,
  labcoat: 600,
  gradcap: 800,
  santahat: 1000,
  xmasshirt: 1000,
  picture: 150,
  rug: 200,
  plant: 200,
  lamp: 300,
  lights: 300,
  beanbag: 400,
  bookshelf: 600,
  desk: 800,
  bed: 1000,
  rename: 500,
};

// The one thing on sale from the start, at a price the super admin asked for.
const startsReleased = (item: PetItem) => item === "rename";

export type PetPricing = {
  items: Record<PetItem, { released: boolean; price: number; discount: number }>;
  /** The last day (Malaysian, "YYYY-MM-DD") discounts apply; null is until changed. */
  discountUntil: string | null;
};

const whole = (v: unknown, max: number): number | null =>
  typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= max ? v : null;

export const isDay = (v: unknown): v is string =>
  typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

/** The stored prices, with the defaults for anything missing or unreadable. */
export function parsePetPricing(stored: string | null | undefined): PetPricing {
  let saved: { items?: Record<string, { released?: unknown; price?: unknown; discount?: unknown }>; discountUntil?: unknown } = {};
  try {
    saved = JSON.parse(stored ?? "{}") ?? {};
  } catch {
    // Unreadable: the defaults below.
  }
  return {
    items: Object.fromEntries(
      PET_ITEMS.map((item) => [
        item,
        {
          released: typeof saved.items?.[item]?.released === "boolean" ? !!saved.items[item].released : startsReleased(item),
          price: whole(saved.items?.[item]?.price, MAX_PET_PRICE) ?? DEFAULT_PRICES[item],
          discount: whole(saved.items?.[item]?.discount, MAX_PET_DISCOUNT) ?? 0,
        },
      ])
    ) as PetPricing["items"],
    discountUntil: isDay(saved.discountUntil) ? saved.discountUntil : null,
  };
}

export const discounted = (price: number, discount: number) => Math.round((price * (100 - discount)) / 100);

export type PetPrice = {
  /** What it costs today. */
  cost: number;
  /** The normal price, while a discount is on. */
  was: number | null;
  discount: number;
};

/** What an item costs on a given day, or null if it is not on sale. */
export function petPrice(pricing: PetPricing, item: PetItem, today: string): PetPrice | null {
  const { released, price, discount } = pricing.items[item];
  if (!released) return null;
  const on = discount > 0 && (!pricing.discountUntil || today <= pricing.discountUntil);
  const cost = on ? discounted(price, discount) : price;
  return cost < price ? { cost, was: price, discount } : { cost, was: null, discount: 0 };
}
