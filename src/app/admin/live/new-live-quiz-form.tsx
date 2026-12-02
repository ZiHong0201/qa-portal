"use client";

import { useActionState, useState } from "react";
import { createLiveQuiz } from "@/lib/actions/live";
import { SECONDS_CHOICES } from "@/lib/live";
import { SetPicker, type PlayableSet } from "./set-picker";

/**
 * Every field is held in state rather than left to the browser: React resets
 * an uncontrolled form after its action runs, so a validation error would
 * otherwise come back with the set, timer and count all wiped.
 */
export function NewLiveQuizForm({
  sets,
  gradeOrder,
}: {
  sets: PlayableSet[];
  gradeOrder: string[];
}) {
  const [state, action, pending] = useActionState(createLiveQuiz, {});
  const [setId, setSetId] = useState("");
  const [seconds, setSeconds] = useState(20);
  const [count, setCount] = useState(10);
  const [shuffle, setShuffle] = useState(true);

  if (sets.length === 0) {
    return <p className="text-sm text-gray-500">No question set has multiple-choice questions yet.</p>;
  }

  const chosen = sets.find((s) => s.id === setId);
  // Until a paper is chosen there is no cap, so keep the count as typed.
  const max = chosen?.count ?? 100;
  const n = Math.min(count, max);

  return (
    <form action={action} className="flex flex-col gap-4">
      {state.error && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>
      )}

      <SetPicker sets={sets} gradeOrder={gradeOrder} value={setId} onChange={setSetId} />

      <div className="flex flex-wrap gap-4">
        <label className="flex flex-col gap-1 text-sm font-medium">
          Time per question
          <select
            name="seconds"
            value={seconds}
            onChange={(e) => setSeconds(Number(e.target.value))}
            className="rounded-md border border-gray-300 px-3 py-2 font-normal"
          >
            {SECONDS_CHOICES.map((s) => (
              <option key={s} value={s}>
                {s} seconds
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-sm font-medium">
          Questions
          <input
            type="number"
            name="count"
            min={1}
            max={max}
            value={n}
            onChange={(e) => setCount(Math.max(1, Number(e.target.value) || 1))}
            className="w-28 rounded-md border border-gray-300 px-3 py-2 font-normal"
          />
          <span className="text-xs font-normal text-gray-500">
            {chosen ? `of ${max} in this set` : "Choose a paper first"}
          </span>
        </label>

        <label className="flex items-center gap-2 self-center text-sm">
          <input
            type="checkbox"
            name="shuffle"
            checked={shuffle}
            onChange={(e) => setShuffle(e.target.checked)}
          />
          Shuffle the questions
        </label>
      </div>

      <p className="text-xs text-gray-500">
        About {Math.ceil((n * (seconds + 15)) / 60)} minutes, allowing time to show each answer.
      </p>

      <button
        type="submit"
        disabled={pending || !chosen}
        className="self-start rounded-md bg-sky-600 px-4 py-2 text-white hover:bg-sky-700 disabled:opacity-50"
      >
        {pending ? "Creating…" : "Create game"}
      </button>
    </form>
  );
}
