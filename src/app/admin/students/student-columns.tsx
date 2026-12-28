"use client";

import { useState, useTransition } from "react";
import { setHiddenStudentColumns } from "@/lib/actions/student-columns";
import { STUDENT_COLUMNS, type StudentColumn } from "@/lib/student-columns";

/**
 * The tick boxes above the students list, and the list itself. An unticked
 * column is hidden, not taken out, so a change waiting to be saved in it is
 * still there: the cells carry a class (HIDE in page.tsx) that answers to the
 * data-hide set here.
 */
export function StudentColumns({
  initialHidden,
  available,
  children,
}: {
  initialHidden: StudentColumn[];
  /** The columns this person's list has: Centre is not always one. */
  available: StudentColumn[];
  children: React.ReactNode;
}) {
  const [hidden, setHidden] = useState(initialHidden);
  const [, start] = useTransition();

  const toggle = (key: StudentColumn) => {
    const next = hidden.includes(key) ? hidden.filter((k) => k !== key) : [...hidden, key];
    setHidden(next);
    start(() => setHiddenStudentColumns(next.join(".")));
  };

  return (
    <div data-hide={hidden.join(" ")} className="group/columns">
      <fieldset className="mb-3 rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm">
        <legend className="sr-only">Columns to show in the table</legend>
        <div className="flex flex-wrap items-center gap-x-4">
          <span aria-hidden="true" className="py-1.5 text-xs font-medium text-gray-500">
            Show in table
          </span>
          {STUDENT_COLUMNS.filter((c) => available.includes(c.key)).map((c) => (
            <label key={c.key} className="flex cursor-pointer items-center gap-1.5 py-1.5 whitespace-nowrap">
              <input
                type="checkbox"
                autoComplete="off"
                checked={!hidden.includes(c.key)}
                onChange={() => toggle(c.key)}
              />
              {c.label}
            </label>
          ))}
        </div>
      </fieldset>
      {children}
    </div>
  );
}
