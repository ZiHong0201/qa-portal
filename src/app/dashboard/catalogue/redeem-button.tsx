"use client";

import { useActionState } from "react";
import { redeemCatalogueItem } from "@/lib/actions/catalogue";
import { useUiLang } from "@/components/ui-language";
import { rewardsText } from "@/lib/text/rewards";

export function RedeemButton({
  itemId,
  cost,
  balance,
  blocked,
}: {
  itemId: string;
  cost: number;
  balance: number;
  /** Why it cannot be exchanged right now, if it cannot - out of stock, limit reached. */
  blocked: string | null;
}) {
  const [state, formAction, pending] = useActionState(redeemCatalogueItem.bind(null, itemId), {});
  const t = rewardsText[useUiLang()].gift;
  const canAfford = balance >= cost;

  if (state.success) {
    return <p className="text-sm font-medium text-green-700">{state.success}</p>;
  }

  // The price is the button's label, so the card needs no separate cost line.
  return (
    <form action={formAction} className="flex flex-col gap-1">
      {state.error && <p className="text-xs text-red-700">{state.error}</p>}
      <button
        type="submit"
        disabled={pending || !canAfford || !!blocked}
        className="w-full rounded-md bg-sky-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-sky-700 disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-500"
      >
        {pending ? t.exchanging : blocked ?? (canAfford ? t.price(cost) : t.needMore(cost - balance))}
      </button>
    </form>
  );
}
