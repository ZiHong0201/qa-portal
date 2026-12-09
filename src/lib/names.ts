// A person's name as typed, tidied: trimmed, runs of spaces made one, so
// "  Mdm   Lim " is saved as "Mdm Lim".
export function tidyName(raw: unknown): string {
  return (typeof raw === "string" ? raw : "").trim().replace(/\s+/g, " ");
}

export const NAME_MAX = 100;
