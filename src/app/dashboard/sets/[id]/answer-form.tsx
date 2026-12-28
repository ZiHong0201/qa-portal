"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import {
  deleteDraftAnswerPhoto,
  submitAnswer,
  type SubmitAnswerState,
} from "@/lib/actions/submissions";
import { MAX_ANSWER_PHOTOS, needsPhoto, needsText, type AnswerMode } from "@/lib/answer-photos";
import { uploadAnswerPhoto } from "@/lib/answer-photos-upload";
import { PhotoCheck } from "./photo-check";
import { useIntegrityTracker, blockingHandlers } from "@/lib/integrity";
import { useUiLang } from "@/components/ui-language";
import { setsText } from "@/lib/text/sets";
import { parseChoiceTable } from "@/lib/table-text";

type Choice = { id: string; text: string };

export function AnswerForm({
  questionId,
  type,
  answerMode = "TEXT",
  studentId,
  choices,
  picked,
  onPick,
  onSubmitted,
  onPendingChange,
}: {
  questionId: string;
  /** For a written question: typed, photos of the working, or both. */
  answerMode?: AnswerMode;
  /** Needed to upload photos into the student's own folder. */
  studentId?: string;
  /**
   * Which input the question needs. A written question has no choices at all,
   * so without this the form would render an empty list and a submit button
   * that can never be satisfied.
   */
  type: "MULTIPLE_CHOICE" | "FREE_RESPONSE";
  choices: Choice[];
  /** The ticked option, held by the deck so the enlarged picture can tick it too. */
  picked: string | null;
  onPick: (choiceId: string) => void;
  onSubmitted: (result: NonNullable<SubmitAnswerState["result"]>) => void;
  /**
   * Reports whether a submission is in flight. The deck uses it to hold the
   * navigation buttons: this form reports its result through an effect, so
   * unmounting it mid-request (by moving to another card) loses the result
   * even though the server has already recorded the answer.
   */
  onPendingChange?: (pending: boolean) => void;
}) {
  const action = submitAnswer.bind(null, questionId);
  const [state, formAction, pending] = useActionState(action, {});
  const { read, countPaste } = useIntegrityTracker(questionId);
  const t = setsText[useUiLang()];
  const table = type === "MULTIPLE_CHOICE" ? parseChoiceTable(choices.map((c) => c.text)) : null;
  const wantsPhoto = type === "FREE_RESPONSE" && needsPhoto(answerMode) && !!studentId;
  const wantsText = type === "FREE_RESPONSE" && needsText(answerMode);
  const [photos, setPhotos] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (state.result) onSubmitted(state.result);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  useEffect(() => {
    onPendingChange?.(pending);
    return () => onPendingChange?.(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending]);

  return (
    <form
      action={(formData) => {
        // Read the signals at submit time and send them with the answer, so
        // the server never has to trust a separate request to arrive.
        const signals = read();
        formData.set("secondsTaken", String(signals.secondsTaken));
        formData.set("awayCount", String(signals.awayCount));
        formData.set("awaySeconds", String(signals.awaySeconds));
        formData.set("pasteAttempts", String(signals.pasteAttempts));
        formAction(formData);
      }}
      className="flex flex-col gap-3"
      {...blockingHandlers(countPaste)}
    >
      {state.error && (
        <p className="rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700">{state.error}</p>
      )}
      {type === "FREE_RESPONSE" ? (
        <div className="flex flex-col gap-3">
          {wantsPhoto && (
            <PhotoPicker
              studentId={studentId!}
              questionId={questionId}
              photos={photos}
              onChange={setPhotos}
              onUploadingChange={setUploading}
            />
          )}
          {wantsText && (
            <div className="flex flex-col gap-1">
              <textarea
                name="answerText"
                required
                rows={wantsPhoto ? 2 : 3}
                autoComplete="off"
                spellCheck={false}
                placeholder={wantsPhoto ? t.typeFinalAnswer : t.typeYourAnswer}
                className="w-full resize-y rounded-lg border border-sky-100 px-3 py-2.5 text-gray-900 outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-100"
              />
              {/* Pasting is blocked across the whole card, so saying so here saves
                  a student wondering why nothing happened. */}
              {!wantsPhoto && <p className="text-xs text-gray-500">{t.writtenHelp}</p>}
            </div>
          )}
        </div>
      ) : table ? (
        // Options printed as a table in the paper: one row per option, with
        // the columns lined up under a heading row. Each row is still a
        // label, so the whole row picks the option.
        <div className="overflow-x-auto">
          <div
            role="radiogroup"
            className="grid gap-y-2"
            style={{ gridTemplateColumns: `auto repeat(${table.rows[0].length}, minmax(6rem, 1fr))` }}
          >
            {table.headers && (
              <div className="col-span-full grid grid-cols-subgrid border-b border-sky-200 text-sm font-semibold text-sky-900">
                <span className="w-9" />
                {table.headers.map((h, j) => (
                  <span key={j} className="border-l border-sky-100 px-3 pb-1.5">
                    {h}
                  </span>
                ))}
              </div>
            )}
            {choices.map((c, i) => (
              <label
                key={c.id}
                className="col-span-full grid grid-cols-subgrid items-center rounded-lg border border-sky-100 py-2.5 transition-colors hover:border-sky-300 hover:bg-sky-50"
              >
                <span className="flex items-center justify-center px-3">
                  <input
                    type="radio"
                    name="choiceId"
                    value={c.id}
                    checked={picked === c.id}
                    onChange={() => onPick(c.id)}
                    required
                    className="shrink-0 accent-sky-600"
                  />
                </span>
                {table.rows[i].map((cell, j) => (
                  <span key={j} className="border-l border-sky-100 px-3">
                    {cell}
                  </span>
                ))}
              </label>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {choices.map((c) => (
            <label
              key={c.id}
              className="flex items-center gap-2 rounded-lg border border-sky-100 px-3 py-2.5 transition-colors hover:border-sky-300 hover:bg-sky-50"
            >
              <input
                    type="radio"
                    name="choiceId"
                    value={c.id}
                    checked={picked === c.id}
                    onChange={() => onPick(c.id)}
                    required
                    className="shrink-0 accent-sky-600"
                  />
              {c.text}
            </label>
          ))}
        </div>
      )}
      <button
        type="submit"
        disabled={pending || uploading || (wantsPhoto && photos.length === 0)}
        className="self-start rounded-lg bg-sky-600 px-4 py-2 font-medium text-white shadow-sm hover:bg-sky-700 disabled:opacity-50"
      >
        {pending ? t.submitting : t.submitAnswer}
      </button>
    </form>
  );
}

/**
 * Photos of the student's working on paper, up to MAX_ANSWER_PHOTOS pages.
 *
 * Each photo is cropped and made black and white on the phone, and uploaded
 * once the student has checked it, so pressing Submit only sends the
 * addresses. A photo removed before submitting is deleted from storage
 * straight away.
 */
function PhotoPicker({
  studentId,
  questionId,
  photos,
  onChange,
  onUploadingChange,
}: {
  studentId: string;
  questionId: string;
  photos: string[];
  onChange: (photos: string[]) => void;
  onUploadingChange: (uploading: boolean) => void;
}) {
  const t = setsText[useUiLang()];
  const inputRef = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<number | null>(null);
  /** The photo just taken, while the student checks how it was cropped. */
  const [checking, setChecking] = useState<File | null>(null);
  /** A checked scan that didn't upload, kept so it needn't be taken again. */
  const [unsent, setUnsent] = useState<Blob | null>(null);

  async function send(scan: Blob) {
    setChecking(null);
    setUnsent(null);
    setProgress(0);
    onUploadingChange(true);
    try {
      const url = await uploadAnswerPhoto(scan, studentId, questionId, setProgress);
      onChange([...photos, url]);
    } catch {
      setUnsent(scan);
    } finally {
      setProgress(null);
      onUploadingChange(false);
    }
  }

  function remove(url: string) {
    onChange(photos.filter((p) => p !== url));
    void deleteDraftAnswerPhoto(url);
  }

  return (
    <div className="flex flex-col gap-2">
      {photos.map((url) => (
        <input key={url} type="hidden" name="photoUrl" value={url} />
      ))}
      {photos.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {photos.map((url, i) => (
            <div key={url} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={url}
                alt={t.photoAlt(i + 1)}
                className="h-32 w-auto rounded-lg border border-sky-200 object-cover"
              />
              <button
                type="button"
                onClick={() => remove(url)}
                className="absolute top-1 right-1 rounded-full bg-white px-2 py-0.5 text-xs font-medium text-rose-700 shadow hover:bg-white"
              >
                {t.removePhoto}
              </button>
            </div>
          ))}
        </div>
      )}

      {photos.length < MAX_ANSWER_PHOTOS && (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={progress !== null}
          className="flex items-center justify-center gap-2 rounded-lg border-2 border-dashed border-sky-300 bg-sky-50/50 px-4 py-4 font-medium text-sky-700 hover:bg-sky-50 disabled:opacity-60"
        >
          <span aria-hidden>📷</span>
          {progress !== null
            ? t.uploadingPhoto(progress)
            : photos.length === 0
              ? t.addPhoto
              : t.addAnotherPhoto}
        </button>
      )}
      {/* No capture attribute: a phone then offers the camera or a photo
          already taken, which matters when the working was photographed
          before opening the portal. */}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = ""; // so the same photo can be picked again
          if (!file) return;
          setUnsent(null);
          setChecking(file);
        }}
      />
      {checking && (
        <PhotoCheck
          // A retake starts over rather than showing the last photo's crop.
          key={`${checking.name} ${checking.lastModified} ${checking.size}`}
          file={checking}
          onUse={(scan) => void send(scan)}
          onRetake={setChecking}
          onClose={() => setChecking(null)}
        />
      )}
      {unsent && (
        <p className="flex flex-wrap items-center gap-2 text-sm text-rose-700">
          {t.photoUploadFailed}
          <button
            type="button"
            onClick={() => void send(unsent)}
            className="rounded-lg border border-rose-300 px-3 py-1 font-medium hover:bg-rose-50"
          >
            {t.photoTryAgain}
          </button>
        </p>
      )}
      <p className="text-xs text-gray-500">{t.photoHelp(MAX_ANSWER_PHOTOS)}</p>
    </div>
  );
}
