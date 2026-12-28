// The columns of the staff's students list that can be shown or hidden. The
// name, and the View and Edit links, are always there.
//
// Kept free of server-only imports so client components can use it too.

export const STUDENT_COLUMNS = [
  { key: "verified", label: "Verification" },
  { key: "email", label: "Email" },
  { key: "centre", label: "Centre" },
  { key: "grade", label: "Grade" },
  { key: "subject", label: "Subject" },
  { key: "balance", label: "Balance" },
] as const;
export type StudentColumn = (typeof STUDENT_COLUMNS)[number]["key"];

/**
 * Holds the columns that were unticked, not the ticked ones, so everything
 * shows until someone chooses otherwise, and a column added later shows too.
 */
export const HIDDEN_COLUMNS_COOKIE = "studentColumnsHidden";

/** Reads the cookie's "email.balance"; anything that is not a column is dropped. */
export function parseHiddenColumns(value: string | undefined): StudentColumn[] {
  const parts = (value ?? "").split(".");
  return STUDENT_COLUMNS.map((c) => c.key).filter((k) => parts.includes(k));
}
