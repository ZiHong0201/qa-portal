"use client";

import { createContext, useContext, useEffect, useState, useTransition } from "react";
import { saveStudentListChanges, type StudentListChange } from "@/lib/actions/students";
import type { CentreOption } from "@/lib/centres";

/**
 * The editable cells on the students list. A change is only noted here, in
 * the browser; nothing is sent until Save is pressed, and then every changed
 * student goes in one request.
 */

type Edit = Partial<Omit<StudentListChange, "studentId">>;
type SetField = <K extends keyof Edit>(studentId: string, field: K, value: Edit[K], saved: Edit[K]) => void;

const EditsContext = createContext<{ edits: Record<string, Edit>; setField: SetField; busy: boolean } | null>(null);

function useEdits() {
  const ctx = useContext(EditsContext);
  if (!ctx) throw new Error("Student editors must sit inside StudentListEdits.");
  return ctx;
}

const same = (a: unknown, b: unknown) =>
  Array.isArray(a) && Array.isArray(b) ? [...a].sort().join(",") === [...b].sort().join(",") : a === b;

export function StudentListEdits({ children }: { children: React.ReactNode }) {
  const [edits, setEdits] = useState<Record<string, Edit>>({});
  const [busy, start] = useTransition();
  const [message, setMessage] = useState<{ error?: string; saved?: number } | null>(null);
  const count = Object.keys(edits).length;

  const setField: SetField = (studentId, field, value, saved) => {
    setMessage(null);
    setEdits((all) => {
      const row = { ...all[studentId] };
      // Changing a cell back to what is saved is no change at all.
      if (same(value, saved)) delete row[field];
      else row[field] = value;
      const next = { ...all };
      if (Object.keys(row).length) next[studentId] = row;
      else delete next[studentId];
      return next;
    });
  };

  // Unsaved changes would be lost by leaving: ask first, whether by a link,
  // the filter form or closing the tab.
  useEffect(() => {
    if (count === 0) return;
    const warn = "You have unsaved changes to students. Leave without saving?";
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    const onClick = (e: MouseEvent) => {
      const link = (e.target as Element | null)?.closest?.("a[href]");
      if (!link || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      if (!window.confirm(warn)) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    const onSubmit = (e: SubmitEvent) => {
      if (!window.confirm(warn)) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("click", onClick, true);
    document.addEventListener("submit", onSubmit, true);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("submit", onSubmit, true);
    };
  }, [count]);

  const save = () =>
    start(async () => {
      const changes = Object.entries(edits).map(([studentId, e]) => ({ studentId, ...e }));
      const r = await saveStudentListChanges(changes);
      if (r.error) setMessage({ error: r.error });
      else {
        setEdits({});
        setMessage({ saved: r.saved });
      }
    });

  return (
    <EditsContext.Provider value={{ edits, setField, busy }}>
      {children}
      <div
        className={`sticky bottom-4 z-20 mt-3 flex flex-wrap items-center justify-end gap-3 rounded-lg border px-4 py-2 text-sm shadow-sm ${
          count ? "border-amber-300 bg-amber-50" : "border-gray-200 bg-white"
        }`}
      >
        <span className={`mr-auto ${message?.error ? "text-rose-700" : count ? "text-amber-800" : "text-gray-500"}`}>
          {message?.error ??
            (count
              ? `${count === 1 ? "1 student" : `${count} students`} changed, not saved yet.`
              : message?.saved
                ? `Saved ${message.saved === 1 ? "1 student" : `${message.saved} students`}.`
                : "Changes to centre, grade and subjects are saved when you press Save.")}
        </span>
        {count > 0 && (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setEdits({});
              setMessage(null);
            }}
            className="rounded-md border border-gray-300 bg-white px-3 py-1.5 hover:bg-gray-50 disabled:opacity-50"
          >
            Discard
          </button>
        )}
        <button
          type="button"
          disabled={busy || count === 0}
          onClick={save}
          className="rounded-md bg-sky-600 px-4 py-1.5 font-medium text-white hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? "Saving…" : "Save changes"}
        </button>
      </div>
    </EditsContext.Provider>
  );
}

/** Amber outline on a cell that differs from what is saved. */
const changed = (on: boolean) => (on ? "ring-2 ring-amber-400" : "");

export function CentreEditor({
  studentId,
  centreId,
  centres,
  allowNone,
}: {
  studentId: string;
  centreId: string | null;
  centres: CentreOption[];
  /** Admins may take a student out of every centre; a teacher only moves them between their own. */
  allowNone: boolean;
}) {
  const { edits, setField, busy } = useEdits();
  const edited = edits[studentId]?.centreId;
  const value = edited ?? centreId ?? "";
  return (
    <select
      value={value}
      disabled={busy}
      onChange={(e) => setField(studentId, "centreId", e.target.value, centreId ?? "")}
      className={`rounded-md border px-2 py-1 text-sm ${
        value ? "border-gray-300" : "border-amber-300 bg-amber-50 text-amber-800"
      } ${changed(edited !== undefined)}`}
    >
      {(allowNone || !centreId) && (
        <option value="" disabled={!allowNone}>
          Unassigned
        </option>
      )}
      {centres.map((c) => (
        <option key={c.id} value={c.id}>
          {c.name}
        </option>
      ))}
    </select>
  );
}

export function GradeEditor({
  studentId,
  grade,
  grades,
}: {
  studentId: string;
  grade: string | null;
  grades: string[];
}) {
  const { edits, setField, busy } = useEdits();
  const edited = edits[studentId]?.grade;
  return (
    <select
      value={edited ?? grade ?? ""}
      disabled={busy}
      onChange={(e) => setField(studentId, "grade", e.target.value, grade ?? "")}
      className={`rounded-md border border-gray-300 px-2 py-1 text-sm ${changed(edited !== undefined)}`}
    >
      {!grade && (
        <option value="" disabled>
          Not set
        </option>
      )}
      {grades.map((g) => (
        <option key={g} value={g}>
          {g}
        </option>
      ))}
    </select>
  );
}

export function SubjectEditor({
  studentId,
  studentSubjects,
  subjects,
}: {
  studentId: string;
  studentSubjects: string[];
  subjects: string[];
}) {
  const { edits, setField, busy } = useEdits();
  const edited = edits[studentId]?.subjects;
  const ticked = edited ?? studentSubjects;
  const toggle = (s: string) =>
    setField(
      studentId,
      "subjects",
      ticked.includes(s) ? ticked.filter((x) => x !== s) : [...ticked, s],
      studentSubjects
    );
  return (
    <div className={`flex flex-wrap items-center gap-x-2 gap-y-1 rounded-md ${changed(edited !== undefined)}`}>
      {subjects.length === 0 && <span className="text-sm text-gray-400">No subjects yet</span>}
      {subjects.map((s) => (
        <label key={s} className="flex items-center gap-1 text-sm whitespace-nowrap">
          <input type="checkbox" checked={ticked.includes(s)} disabled={busy} onChange={() => toggle(s)} />
          {s}
        </label>
      ))}
    </div>
  );
}
