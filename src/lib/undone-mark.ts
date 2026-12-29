// What an undone mark had, kept on the answer so that undoing it does not
// throw away the comment: the marking form starts from it again.

export type UndoneMark = { points: number; comment: string };

export function parseUndoneMark(value: string | null): UndoneMark | null {
  if (!value) return null;
  try {
    const v = JSON.parse(value) as UndoneMark;
    return Number.isInteger(v.points) && typeof v.comment === "string" ? v : null;
  } catch {
    return null;
  }
}
