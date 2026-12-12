// The Day / Night switch. Kept in a cookie so the server can draw the page
// in the right theme from the first byte, with no flash of the other one.

export const THEME_COOKIE = "theme";
export type Theme = "light" | "dark";

export function isTheme(value: unknown): value is Theme {
  return value === "light" || value === "dark";
}
