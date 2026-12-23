"use client";

import { startTransition, useActionState, useState } from "react";
import { PetArt } from "@/components/pet-art";
import { updatePetItems } from "@/lib/actions/pet-items";
import {
  CLOTHES,
  FOODS,
  FURNITURE,
  MAX_PET_DISCOUNT,
  MAX_PET_PRICE,
  PET_ITEMS,
  SERVICES,
  byKind,
  discounted,
  isClothing,
  isFood,
  type PetItem,
  type PetPricing,
} from "@/lib/pet-house";
import { DEFAULT_LOOK } from "@/lib/study-pet";
import { petText } from "@/lib/text/pet";

type Group = [string, readonly PetItem[]];
const CLOTHES_GROUPS = byKind(CLOTHES).map(({ kind, items }): Group => [petText.clothesKinds[kind], items]);

/** The tables, a column at a time. */
const COLUMNS: Group[][] = [
  [["Snacks", FOODS], ["Other", SERVICES]],
  CLOTHES_GROUPS,
  [["Furniture", FURNITURE]],
];

/** What one discount can be set on at once. */
const BULK_GROUPS: Group[] = [
  ["Everything", PET_ITEMS],
  ["Snacks", FOODS],
  ["All clothes", CLOTHES],
  ...CLOTHES_GROUPS,
  ["Furniture", FURNITURE],
  ["Other", SERVICES],
];

function Picture({ item }: { item: PetItem }) {
  if (item === "rename") {
    return (
      <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center text-xl">
        ✏️
      </span>
    );
  }
  // Clothes are drawn in place on a pet-sized picture, so they need the pet.
  if (isClothing(item)) return <PetArt look={{ ...DEFAULT_LOOK, wearing: [item] }} still className="h-9 w-9 shrink-0" />;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`/pet/${isFood(item) ? "food" : "house"}/${item}.png`} alt="" className={`w-9 shrink-0 ${item === "lights" ? "h-4 object-cover object-left" : "h-9 object-contain"}`} />
  );
}

/** Every Pet House item: whether it is on sale, its price in points, and any discount. */
export function PetItemsForm({ pricing, today }: { pricing: PetPricing; today: string }) {
  const [state, save, pending] = useActionState(updatePetItems, {});
  // Kept as typed, so a box can be cleared and retyped.
  const [rows, setRows] = useState(
    () =>
      Object.fromEntries(
        PET_ITEMS.map((i) => [
          i,
          {
            released: pricing.items[i].released,
            price: String(pricing.items[i].price),
            discount: String(pricing.items[i].discount),
          },
        ])
      ) as Record<PetItem, { released: boolean; price: string; discount: string }>
  );
  const [until, setUntil] = useState(pricing.discountUntil ?? "");
  const [bulk, setBulk] = useState("");

  const set = (item: PetItem, field: "price" | "discount", value: string) =>
    setRows((r) => ({ ...r, [item]: { ...r[item], [field]: value } }));
  const release = (items: readonly PetItem[], released: boolean) =>
    setRows((r) => ({ ...r, ...Object.fromEntries(items.map((i) => [i, { ...r[i], released }])) }));
  const applyTo = (items: readonly PetItem[]) =>
    setRows((r) => ({ ...r, ...Object.fromEntries(items.map((i) => [i, { ...r[i], discount: bulk || "0" }])) }));

  const onSale = PET_ITEMS.filter((i) => pricing.items[i].released);
  const onOffer = onSale.some((i) => pricing.items[i].discount > 0);
  const saleEnded = !!pricing.discountUntil && pricing.discountUntil < today;
  const ended = !!until && until < today;
  const box = "rounded-md border border-gray-300 px-2 py-1 text-sm";

  return (
    <details className="mb-6 rounded-lg border border-gray-200 bg-white p-4">
      <summary className="cursor-pointer text-sm font-medium text-gray-800">
        Pet items
        <span className="mt-1 block text-xs font-normal text-gray-500">
          {onSale.length} of {PET_ITEMS.length} items released to students at every centre.
          {onOffer && (saleEnded ? " The discounts have ended." : " Discounts are on.")} Open to choose what is
          released, and to set prices and discounts.
        </span>
      </summary>
      {/* Submitted by hand: a form action would clear what was typed. */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          startTransition(() => save(data));
        }}
        className="mt-4 flex flex-col gap-4"
      >
        <div className="flex flex-wrap items-end gap-x-6 gap-y-3 rounded-md bg-gray-50 p-3">
          <label className="flex flex-col gap-1 text-xs font-medium text-gray-700">
            Set the same discount on many
            <span className="flex flex-wrap items-center gap-2 font-normal">
              <input
                type="number"
                min={0}
                max={MAX_PET_DISCOUNT}
                value={bulk}
                onChange={(e) => setBulk(e.target.value)}
                placeholder="0"
                className={`w-16 ${box}`}
              />
              %
              {BULK_GROUPS.map(([label, items]) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => applyTo(items)}
                  className="rounded-md border border-gray-300 bg-white px-2 py-1 text-xs hover:bg-gray-100"
                >
                  {label}
                </button>
              ))}
            </span>
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-gray-700">
            Last day of the discounts (optional)
            <input
              type="date"
              name="discountUntil"
              value={until}
              onChange={(e) => setUntil(e.target.value)}
              className={`font-normal ${box}`}
            />
          </label>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          {COLUMNS.map((groups) => (
            <div key={groups[0][0]} className="flex flex-col gap-5">
              {groups.map(([title, items]) => (
                <table key={title} className="w-full self-start text-sm">
                  <thead>
                    <tr className="text-left text-xs text-gray-500">
                      <th className="pb-1 text-sm font-medium text-gray-800">
                        <label className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            aria-label={`Release all ${title.toLowerCase()}`}
                            checked={items.every((i) => rows[i].released)}
                            onChange={(e) => release(items, e.target.checked)}
                          />
                          {title}
                        </label>
                      </th>
                      <th className="pb-1 font-normal">Points</th>
                      <th className="pb-1 font-normal">Off %</th>
                      <th className="pb-1 text-right font-normal">Pays</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item) => {
                      const { released, price, discount } = rows[item];
                      const pays = discounted(Number(price), ended ? 0 : Number(discount));
                      return (
                        <tr key={item} className="border-t border-gray-100">
                          <td className="py-1 pr-2">
                            <label className={`flex items-center gap-2 ${released ? "" : "text-gray-500"}`}>
                              <input
                                type="checkbox"
                                name={`released:${item}`}
                                checked={released}
                                onChange={(e) => release([item], e.target.checked)}
                              />
                              <span className={released ? "" : "opacity-40"}>
                                <Picture item={item} />
                              </span>
                              {petText.items[item]}
                            </label>
                          </td>
                          <td className="py-1 pr-2">
                            <input
                              type="number"
                              name={`price:${item}`}
                              aria-label={`${petText.items[item]} price`}
                              min={0}
                              max={MAX_PET_PRICE}
                              required
                              value={price}
                              onChange={(e) => set(item, "price", e.target.value)}
                              className={`w-20 ${box}`}
                            />
                          </td>
                          <td className="py-1 pr-2">
                            <input
                              type="number"
                              name={`discount:${item}`}
                              aria-label={`${petText.items[item]} discount`}
                              min={0}
                              max={MAX_PET_DISCOUNT}
                              required
                              value={discount}
                              onChange={(e) => set(item, "discount", e.target.value)}
                              className={`w-14 ${box}`}
                            />
                          </td>
                          <td className={`py-1 text-right ${pays < Number(price) ? "font-semibold text-green-700" : "text-gray-500"}`}>
                            {Number.isFinite(pays) ? pays : ""}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              ))}
            </div>
          ))}
        </div>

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
          <p className="text-xs text-gray-500">
            Ticked items are on sale. Unticking one stops new sales; students who already have it keep it.
          </p>
        </div>
      </form>
    </details>
  );
}
