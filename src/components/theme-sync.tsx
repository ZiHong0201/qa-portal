"use client";

import { useEffect } from "react";
import type { Theme } from "@/lib/theme";

/**
 * Keeps <html data-theme> in step with the theme the server chose.
 *
 * The root layout sets the attribute, but React leaves <html> attributes as
 * they were when the page moves on without a full load - logging out lands on
 * the login page that way, which is drawn in Day (see getTheme), and would
 * otherwise keep the Night it was showing a moment before. Logging in again
 * brings Night back the same way.
 */
export function ThemeSync({ theme }: { theme: Theme }) {
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  return null;
}
