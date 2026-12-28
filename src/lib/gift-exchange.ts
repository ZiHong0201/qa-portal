/**
 * The gift exchange opens only now and then - about once every three months -
 * and the rest of the time students see a "Coming soon" banner over the gifts
 * and cannot exchange. An admin switches it on /admin/catalogue, per centre,
 * so one centre's admin never opens or closes another's.
 *
 * Kept in PortalSetting as "true" (open) or "false" (banner showing). A centre
 * never switched counts as not open yet.
 */
export const GIFT_EXCHANGE_OPEN_KEY = "giftExchange.open";

/** The setting's key for one centre; null is the students with no centre yet. */
export function giftExchangeKey(centreId: string | null): string {
  return `${GIFT_EXCHANGE_OPEN_KEY}:${centreId ?? "none"}`;
}

export function giftExchangeSwitchedOn(stored: string | null | undefined): boolean {
  return stored === "true";
}
