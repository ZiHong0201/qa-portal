/** How long a released set keeps its New tag, unless the student starts it first. */
export const NEW_SET_DAYS = 14;

/** Sets released after this moment are still tagged New. */
export function newSetsSince(now: Date): Date {
  return new Date(now.getTime() - NEW_SET_DAYS * 24 * 60 * 60 * 1000);
}
