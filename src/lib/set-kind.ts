// What kind of set a title names, for the tabs in /admin/sets. A subject with
// past-year, practice and earlier topic sets has hundreds of rows, and one
// kind pushes the others far down the list. Imported sets carry the kind in
// their title ("…, Past Year Set 2 (DLP)", "…, Practice Set 3"); anything else
// is "other".
export const SET_KINDS = ["past-year", "practice", "other"] as const;
export type SetKind = (typeof SET_KINDS)[number];

export const SET_KIND_LABEL: Record<SetKind, string> = {
  "past-year": "Past Year",
  practice: "Practice",
  other: "Other sets",
};

export function setKind(title: string): SetKind {
  if (/\bpast[\s-]?years?\b/i.test(title)) return "past-year";
  if (/\bpractice\b/i.test(title)) return "practice";
  return "other";
}
