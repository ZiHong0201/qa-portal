"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { addRecordingLink } from "@/lib/actions/recordings";
import { addDays, classNameFor, RECORDING_KEEP_DAYS } from "@/lib/recordings";

/**
 * For a teacher with a Zoom link and no recordings.csv: paste the link, say
 * which class it was, and it is on students' Recordings page straight away.
 */
export function AddLinkForm({
  centreId,
  grades,
  subjects,
  today,
}: {
  centreId: string;
  grades: string[];
  subjects: string[];
  /** Today in Malaysia, "YYYY-MM-DD" - the class date it starts on. */
  today: string;
}) {
  const [state, formAction, pending] = useActionState(addRecordingLink, {});
  const [grade, setGrade] = useState(grades[0] ?? "");
  const [subject, setSubject] = useState(subjects[0] ?? "");
  const [day, setDay] = useState(today);
  // Follows the class date until the teacher sets it themselves.
  const [deletesOn, setDeletesOn] = useState(addDays(today, RECORDING_KEEP_DAYS));
  const [deletesTouched, setDeletesTouched] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  // A saved link clears the fields that change from lesson to lesson; the
  // form and subject stay, since the next link is usually the same class.
  useEffect(() => {
    if (!state.success || !formRef.current) return;
    for (const name of ["shareLink", "lesson"]) {
      const input = formRef.current.elements.namedItem(name);
      if (input instanceof HTMLInputElement) input.value = "";
    }
  }, [state]);

  function changeDay(value: string) {
    setDay(value);
    if (!deletesTouched && /^\d{4}-\d{2}-\d{2}$/.test(value)) setDeletesOn(addDays(value, RECORDING_KEEP_DAYS));
  }

  const field = "w-full rounded-md border border-gray-300 px-3 py-2 text-sm";
  const label = "mb-1 block text-xs font-medium text-gray-700";

  return (
    <form ref={formRef} action={formAction} className="flex flex-col gap-3">
      <input type="hidden" name="centreId" value={centreId} />

      <div>
        <label className={label} htmlFor="shareLink">
          Zoom share link
        </label>
        <input
          id="shareLink"
          name="shareLink"
          type="url"
          required
          placeholder="https://us06web.zoom.us/rec/share/…"
          className={field}
        />
        <p className="mt-1 text-xs text-gray-500">
          Use the link Zoom gives under Share. If it has a passcode, copy the link with the passcode
          included so students are not asked for one.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={label} htmlFor="grade">
            Form
          </label>
          <select id="grade" name="grade" value={grade} onChange={(e) => setGrade(e.target.value)} className={field}>
            {grades.map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
        </div>
        <div>
          <label className={label} htmlFor="subject">
            Subject
          </label>
          <select id="subject" name="subject" value={subject} onChange={(e) => setSubject(e.target.value)} className={field}>
            {subjects.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className={label} htmlFor="lesson">
          Lesson
        </label>
        <input
          id="lesson"
          name="lesson"
          required
          maxLength={100}
          placeholder={`e.g. ${grade && subject ? classNameFor(grade, subject) : "F4 PHY"} DEC L2`}
          className={field}
        />
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div>
          <label className={label} htmlFor="day">
            Class date
          </label>
          <input
            id="day"
            name="day"
            type="date"
            required
            value={day}
            onChange={(e) => changeDay(e.target.value)}
            className={field}
          />
        </div>
        <div>
          <label className={label} htmlFor="startTime">
            Started at
          </label>
          <input id="startTime" name="startTime" type="time" required className={field} />
        </div>
        <div>
          <label className={label} htmlFor="minutes">
            Minutes long
          </label>
          <input
            id="minutes"
            name="minutes"
            type="number"
            inputMode="numeric"
            min={1}
            max={600}
            required
            placeholder="90"
            className={field}
          />
        </div>
      </div>

      <div>
        <label className={label} htmlFor="deletesOn">
          Zoom deletes it on
        </label>
        <input
          id="deletesOn"
          name="deletesOn"
          type="date"
          required
          value={deletesOn}
          onChange={(e) => {
            setDeletesOn(e.target.value);
            setDeletesTouched(true);
          }}
          className={field}
        />
        <p className="mt-1 text-xs text-gray-500">
          Filled in as {RECORDING_KEEP_DAYS} days after the class. Students can watch it until the day before.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-sky-600 px-3 py-1.5 text-sm text-white hover:bg-sky-700 disabled:opacity-50"
        >
          {pending ? "Adding…" : "Add recording"}
        </button>
        {state.error && <p className="text-xs text-rose-700">{state.error}</p>}
        {state.success && <p className="text-xs text-green-700">{state.success}</p>}
      </div>
    </form>
  );
}
