"use client";

import { startTransition, useActionState, useState } from "react";
import type { FormState } from "@/lib/actions/auth";
import { createClassSlot } from "@/lib/actions/timetable";
import type { CentreOption } from "@/lib/centres";
import { WEEKDAYS_EN } from "@/lib/timetable";

// Monday first, the way a school week reads.
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

const field = "w-full rounded-md border border-gray-300 bg-white px-3 py-2";

export function SlotForm({
  centres,
  grades,
  subjects,
}: {
  centres: CentreOption[];
  grades: string[];
  subjects: string[];
}) {
  // Every field is held here, and the form is sent by hand rather than through
  // <form action>: React resets an action's form after each submit, which
  // wiped a half-typed class on a mistake (and the selects even when held). After a class is added only the times and extras are cleared -
  // the centre, form, subject and day stay, since a class's week is usually
  // typed in one after another.
  const [values, setValues] = useState({
    centreId: centres.length === 1 ? centres[0].id : "",
    grade: "",
    subject: "",
    weekday: "1",
    startTime: "",
    endTime: "",
    teacher: "",
    place: "",
  });
  const bind = (name: keyof typeof values) => ({
    name,
    value: values[name],
    onChange: (e: { target: { value: string } }) => setValues((v) => ({ ...v, [name]: e.target.value })),
  });
  const [state, formAction, pending] = useActionState(async (prev: FormState, formData: FormData) => {
    const result = await createClassSlot(prev, formData);
    if (!result.error) setValues((v) => ({ ...v, startTime: "", endTime: "", teacher: "", place: "" }));
    return result;
  }, {});

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const formData = new FormData(e.currentTarget);
        startTransition(() => formAction(formData));
      }}
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
    >
      {state.error && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 sm:col-span-2 lg:col-span-4">{state.error}</p>
      )}
      <label className="text-sm font-medium">
        Centre
        <select {...bind("centreId")} required className={`mt-1 ${field}`}>
          {centres.length !== 1 && <option value="">Choose…</option>}
          {centres.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      <label className="text-sm font-medium">
        Form
        <select {...bind("grade")} required className={`mt-1 ${field}`}>
          <option value="">Choose…</option>
          {grades.map((g) => (
            <option key={g}>{g}</option>
          ))}
        </select>
      </label>
      <label className="text-sm font-medium">
        Subject
        <select {...bind("subject")} required className={`mt-1 ${field}`}>
          <option value="">Choose…</option>
          {subjects.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
      <label className="text-sm font-medium">
        Day
        <select {...bind("weekday")} required className={`mt-1 ${field}`}>
          {DAY_ORDER.map((d) => (
            <option key={d} value={d}>
              {WEEKDAYS_EN[d]}
            </option>
          ))}
        </select>
      </label>
      <label className="text-sm font-medium">
        Starts
        <input type="time" {...bind("startTime")} required className={`mt-1 ${field}`} />
      </label>
      <label className="text-sm font-medium">
        Ends
        <input type="time" {...bind("endTime")} required className={`mt-1 ${field}`} />
      </label>
      <label className="text-sm font-medium">
        Teacher <span className="font-normal text-gray-500">(optional)</span>
        <input {...bind("teacher")} maxLength={60} placeholder="Mr Tan" className={`mt-1 ${field}`} />
      </label>
      <label className="text-sm font-medium">
        Place <span className="font-normal text-gray-500">(optional)</span>
        <input {...bind("place")} maxLength={60} placeholder="Room 2, or Zoom" className={`mt-1 ${field}`} />
      </label>
      <div className="sm:col-span-2 lg:col-span-4">
        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-sky-600 px-4 py-2 text-white hover:bg-sky-700 disabled:opacity-50"
        >
          {pending ? "Adding…" : "Add class"}
        </button>
      </div>
    </form>
  );
}
