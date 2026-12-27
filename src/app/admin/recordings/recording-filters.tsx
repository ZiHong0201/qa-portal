"use client";

import Link from "next/link";

export type RecordingStatus = "live" | "off" | "gone";

const STATUS_LABELS: Record<RecordingStatus, string> = {
  live: "Students can see it",
  off: "Switched off",
  gone: "No longer watchable",
};

/**
 * The filters above the recordings list. A plain GET form, so the filtered
 * list is an address that can be bookmarked or shared; picking from a menu
 * applies it straight away, and the search box on Enter.
 */
export function RecordingFilters({
  centreId,
  values,
  options,
  shown,
  total,
}: {
  centreId: string;
  values: { form: string; subject: string; by: string; status: string; q: string };
  options: {
    forms: string[];
    subjects: string[];
    senders: { id: string; name: string }[];
    /** Whether any recording came in without a teacher's key. */
    anyUnsent: boolean;
  };
  shown: number;
  total: number;
}) {
  const filtering = Object.values(values).some(Boolean);
  const submit = (e: React.ChangeEvent<HTMLSelectElement>) => e.currentTarget.form?.requestSubmit();
  const select = "rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm";
  // Leave blank filters out of the address, so it reads ?subject=Physics
  // rather than a row of empty fields.
  const dropBlanks = (e: React.FormEvent<HTMLFormElement>) => {
    for (const el of Array.from(e.currentTarget.elements)) {
      if ((el instanceof HTMLInputElement || el instanceof HTMLSelectElement) && el.name && !el.value.trim()) {
        el.disabled = true;
      }
    }
  };

  return (
    <form method="get" action="/admin/recordings" onSubmit={dropBlanks} className="mb-3 flex flex-wrap items-center gap-2">
      <input type="hidden" name="centre" value={centreId} />
      <input
        type="search"
        name="q"
        defaultValue={values.q}
        placeholder="Search lesson, e.g. DEC L1"
        aria-label="Search lessons"
        className="w-48 rounded-md border border-gray-300 px-2 py-1.5 text-sm"
      />
      <select name="form" defaultValue={values.form} onChange={submit} aria-label="Form" className={select}>
        <option value="">All forms</option>
        {options.forms.map((f) => (
          <option key={f} value={f}>
            {f}
          </option>
        ))}
      </select>
      <select name="subject" defaultValue={values.subject} onChange={submit} aria-label="Subject" className={select}>
        <option value="">All subjects</option>
        {options.subjects.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </select>
      <select name="by" defaultValue={values.by} onChange={submit} aria-label="Sent by" className={select}>
        <option value="">Anyone</option>
        {options.senders.map((t) => (
          <option key={t.id} value={t.id}>
            {t.name}
          </option>
        ))}
        {options.anyUnsent && <option value="none">No teacher (upload or shared token)</option>}
      </select>
      <select name="status" defaultValue={values.status} onChange={submit} aria-label="Status" className={select}>
        <option value="">Any status</option>
        {(Object.keys(STATUS_LABELS) as RecordingStatus[]).map((s) => (
          <option key={s} value={s}>
            {STATUS_LABELS[s]}
          </option>
        ))}
      </select>
      <button type="submit" className="rounded-md bg-sky-600 px-3 py-1.5 text-sm text-white hover:bg-sky-700">
        Filter
      </button>
      {filtering && (
        <Link href={`/admin/recordings?centre=${centreId}`} className="text-sm text-sky-700 hover:underline">
          Clear
        </Link>
      )}
      <span className="ml-auto text-xs text-gray-500">
        {filtering ? `${shown} of ${total} recordings` : `${total} recordings`}
      </span>
    </form>
  );
}
