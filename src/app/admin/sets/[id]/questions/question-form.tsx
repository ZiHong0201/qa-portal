"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import type { FormState } from "@/lib/actions/auth";
import { setImageInput } from "@/lib/image-upload";
import { ANSWER_MODES, type AnswerMode } from "@/lib/answer-photos";

const MAX_CHOICES = 6;

export type QuestionKind = "MULTIPLE_CHOICE" | "FREE_RESPONSE";

type InitialQuestion = {
  type: QuestionKind;
  answerMode?: AnswerMode;
  body: string;
  points: number;
  explanation: string | null;
  diagramUrl: string | null;
  choices: { text: string; isCorrect: boolean }[];
};

export function QuestionForm({
  action,
  initial,
  submitLabel,
  submissionCount,
}: {
  action: (prevState: FormState, formData: FormData) => Promise<FormState>;
  initial?: InitialQuestion;
  submitLabel: string;
  submissionCount?: number;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const [type, setType] = useState<QuestionKind>(initial?.type ?? "MULTIPLE_CHOICE");
  // Answers already given were marked as this type, so it stays fixed.
  const typeLocked = !!submissionCount;
  const subjective = type === "FREE_RESPONSE";

  const initialChoices = initial?.choices?.length
    ? initial.choices
    : [
        { text: "", isCorrect: true },
        { text: "", isCorrect: false },
      ];
  const correctDefaultIndex = Math.max(
    initialChoices.findIndex((c) => c.isCorrect),
    0
  );

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {state.error && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>
      )}
      {!!submissionCount && (
        <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">
          {submissionCount} student{submissionCount === 1 ? " has" : "s have"} already answered
          this question. Their marks won&apos;t change, but the{" "}
          {subjective ? "marking scheme" : "correct answer"} shown to them will update to match
          your edit.
        </p>
      )}

      <fieldset>
        <legend className="mb-1 block text-sm font-medium">Question type</legend>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["MULTIPLE_CHOICE", "Multiple choice", "Marked automatically"],
              ["FREE_RESPONSE", "Subjective", "Written answer, marked by a teacher"],
            ] as const
          ).map(([value, label, note]) => (
            <label
              key={value}
              className={`flex cursor-pointer items-start gap-2 rounded-md border px-3 py-2 text-sm ${
                type === value ? "border-sky-400 bg-sky-50" : "border-gray-300"
              } ${typeLocked && type !== value ? "cursor-not-allowed opacity-50" : ""}`}
            >
              <input
                type="radio"
                name="type"
                value={value}
                checked={type === value}
                disabled={typeLocked && type !== value}
                onChange={() => setType(value)}
                className="mt-1"
              />
              <span>
                <span className="block font-medium">{label}</span>
                <span className="block text-xs text-gray-500">{note}</span>
              </span>
            </label>
          ))}
        </div>
        {typeLocked && (
          <p className="mt-1 text-xs text-gray-500">
            The type can&apos;t change once students have answered.
          </p>
        )}
      </fieldset>

      {subjective && <AnswerModeField initial={initial?.answerMode ?? "TEXT"} />}

      <div>
        <label className="mb-1 block text-sm font-medium" htmlFor="body">
          Question
        </label>
        <textarea
          id="body"
          name="body"
          required
          rows={4}
          defaultValue={initial?.body}
          className="w-full rounded-md border border-gray-300 px-3 py-2"
        />
        <p className="mt-1 text-xs text-gray-500">
          For a table, put each row on its own line with the cells separated by &ldquo; | &rdquo;.
          The first row is the heading row.
        </p>
      </div>

      <DiagramField initialUrl={initial?.diagramUrl ?? null} />

      <div>
        <label className="mb-1 block text-sm font-medium" htmlFor="points">
          Marks
        </label>
        <input
          id="points"
          name="points"
          type="number"
          min={1}
          max={1000}
          required
          defaultValue={initial?.points ?? 1}
          className="w-32 rounded-md border border-gray-300 px-3 py-2"
        />
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium" htmlFor="explanation">
          {subjective ? "Marking scheme / model answer (optional)" : "Explanation (optional)"}
        </label>
        <textarea
          id="explanation"
          name="explanation"
          rows={subjective ? 5 : 3}
          defaultValue={initial?.explanation ?? ""}
          placeholder={
            subjective
              ? "Shown to the teacher when marking, and to the student once their answer is marked."
              : "Shown to students if they answer incorrectly, along with the correct answer."
          }
          className="w-full rounded-md border border-gray-300 px-3 py-2"
        />
      </div>

      {!subjective && (
        <div>
          <label className="mb-2 block text-sm font-medium">
            Options (select the correct one)
          </label>
          <div className="flex flex-col gap-2">
            {Array.from({ length: MAX_CHOICES }).map((_, i) => (
              <div key={i} className="flex items-center gap-2">
                <input
                  type="radio"
                  name="correctChoice"
                  value={String(i)}
                  defaultChecked={i === correctDefaultIndex}
                  required={i === 0}
                />
                <input
                  type="text"
                  name="choiceText"
                  defaultValue={initialChoices[i]?.text ?? ""}
                  placeholder={i < 2 ? `Option ${i + 1} (required)` : `Option ${i + 1} (optional)`}
                  className="flex-1 rounded-md border border-gray-300 px-3 py-2"
                />
              </div>
            ))}
          </div>
          <p className="mt-1 text-xs text-gray-500">
            For options set out as a table, write each option as &ldquo;Column: value | Column:
            value&rdquo;, with the same columns in every option.
          </p>
        </div>
      )}

      <button
        type="submit"
        disabled={pending}
        className="self-start rounded-md bg-sky-600 px-4 py-2 text-white hover:bg-sky-700 disabled:opacity-50"
      >
        {pending ? "Saving..." : submitLabel}
      </button>
    </form>
  );
}

/** How the student answers a subjective question: typed, photo of working, or both. */
function AnswerModeField({ initial }: { initial: AnswerMode }) {
  const [mode, setMode] = useState<AnswerMode>(initial);
  return (
    <fieldset>
      <legend className="mb-1 block text-sm font-medium">Student answers by</legend>
      <div className="flex flex-wrap gap-2">
        {ANSWER_MODES.map((m) => (
          <label
            key={m.value}
            className={`flex cursor-pointer items-start gap-2 rounded-md border px-3 py-2 text-sm ${
              mode === m.value ? "border-sky-400 bg-sky-50" : "border-gray-300"
            }`}
          >
            <input
              type="radio"
              name="answerMode"
              value={m.value}
              checked={mode === m.value}
              onChange={() => setMode(m.value)}
              className="mt-1"
            />
            <span>
              <span className="block font-medium">{m.label}</span>
              <span className="block text-xs text-gray-500">{m.note}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function DiagramField({ initialUrl }: { initialUrl: string | null }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(initialUrl);
  const [fileName, setFileName] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const [size, setSize] = useState<string | null>(null);

  async function applyFile(picked: File | undefined | null) {
    if (!picked || !inputRef.current) return;
    setImageError(null);
    const result = await setImageInput(inputRef.current, picked);
    if ("error" in result) {
      setImageError(result.error);
      setFileName(null);
      setPreviewUrl(initialUrl);
      return;
    }
    setFileName(result.file.name);
    setPreviewUrl(URL.createObjectURL(result.file));
  }

  useEffect(() => {
    function onPaste(e: ClipboardEvent) {
      const item = Array.from(e.clipboardData?.items ?? []).find((i) =>
        i.type.startsWith("image/")
      );
      if (!item) return;
      e.preventDefault();
      applyFile(item.getAsFile());
    }
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  });

  return (
    <div>
      <label className="mb-1 block text-sm font-medium" htmlFor="diagram">
        Diagram (optional)
      </label>
      <div
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragOver(true);
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragOver(false);
          applyFile(e.dataTransfer.files?.[0]);
        }}
        className={`flex cursor-pointer flex-col items-center gap-3 rounded-md border-2 border-dashed px-4 py-6 text-center transition-colors ${
          isDragOver ? "border-blue-400 bg-blue-50" : "border-gray-300 hover:bg-gray-50"
        }`}
      >
        {previewUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={previewUrl}
            alt="Diagram preview"
            onLoad={(e) => setSize(`${e.currentTarget.naturalWidth} × ${e.currentTarget.naturalHeight} px`)}
            // Shown whole, at the size students see it (never larger than the box).
            className="h-auto max-h-80 w-auto max-w-full rounded-md border border-gray-200 object-contain"
          />
        ) : (
          <p className="text-sm text-gray-500">
            Drag and drop an image here, paste from clipboard, or click to browse
          </p>
        )}
        <p className="text-xs text-gray-500">
          {[fileName ?? (previewUrl ? "Drop, paste, or click to replace" : "PNG, JPEG, or WebP"), previewUrl && size]
            .filter(Boolean)
            .join(" · ")}
        </p>
        <input
          ref={inputRef}
          id="diagram"
          name="diagram"
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={(e) => applyFile(e.target.files?.[0])}
        />
      </div>
      {imageError && (
        <p role="alert" className="mt-2 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {imageError}
        </p>
      )}
    </div>
  );
}
