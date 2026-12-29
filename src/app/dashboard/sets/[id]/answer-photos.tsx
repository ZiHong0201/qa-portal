"use client";

import { useRef, useState } from "react";
import { deleteDraftAnswerPhoto } from "@/lib/actions/submissions";
import { MAX_ANSWER_PHOTOS } from "@/lib/answer-photos";
import { UploadError, type UploadProblem, uploadAnswerPhoto } from "@/lib/answer-photos-upload";
import { useUiLang } from "@/components/ui-language";
import { setsText } from "@/lib/text/sets";
import { PhotoCheck } from "./photo-check";

/**
 * Taking photos of the student's paper, up to MAX_ANSWER_PHOTOS pages.
 *
 * Each photo is cropped and made black and white on the phone, and uploaded
 * once the student has checked it, so sending the answers only sends the
 * addresses. A photo removed before sending is deleted from storage straight
 * away.
 *
 * A hook, because two buttons open the camera: the one that explains it above
 * the parts, and the one in the bar for a student who has read to the end.
 * `dialogs` must be on the page once.
 */
export function useAnswerPhotos({
  questionId,
  photos,
  onAdd,
  onRemove,
}: {
  /** The photo is stored under this question. */
  questionId: string;
  photos: string[];
  onAdd: (url: string) => void;
  onRemove: (url: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<number | null>(null);
  /** The photo just taken, while the student checks how it was cropped. */
  const [checking, setChecking] = useState<File | null>(null);
  /** A checked scan that didn't upload, kept so it needn't be taken again. */
  const [unsent, setUnsent] = useState<{ scan: Blob; problem: UploadProblem } | null>(null);

  async function send(scan: Blob) {
    setChecking(null);
    setUnsent(null);
    setProgress(0);
    try {
      onAdd(await uploadAnswerPhoto(scan, questionId, setProgress));
    } catch (error) {
      setUnsent({ scan, problem: error instanceof UploadError ? error.problem : "portal" });
    } finally {
      setProgress(null);
    }
  }

  return {
    take: () => inputRef.current?.click(),
    /** Percent uploaded, or null. */
    progress,
    full: photos.length >= MAX_ANSWER_PHOTOS,
    retry: unsent ? () => void send(unsent.scan) : null,
    /** Why the last one didn't upload. */
    problem: unsent?.problem ?? null,
    remove: (url: string) => {
      onRemove(url);
      void deleteDraftAnswerPhoto(url);
    },
    dialogs: (
      <>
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
      </>
    ),
  };
}

export type AnswerPhotos = ReturnType<typeof useAnswerPhotos>;

/** The photos taken so far, each with its Remove, and what is happening to the next one. */
export function PhotoStrip({ photos, camera }: { photos: string[]; camera: AnswerPhotos }) {
  const t = setsText[useUiLang()];
  return (
    <>
      {photos.length > 0 && (
        <ul className="flex flex-wrap gap-3">
          {photos.map((url, i) => (
            <li key={url} className="flex flex-col items-center">
              <a href={url} target="_blank" rel="noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={url}
                  alt={t.photoAlt(i + 1)}
                  className="h-32 w-auto max-w-40 rounded-lg border border-sky-200 bg-[#fff] object-contain"
                />
              </a>
              <button
                type="button"
                onClick={() => camera.remove(url)}
                className="min-h-10 px-3 text-sm font-medium text-rose-700 hover:underline"
              >
                {t.removePhoto}
              </button>
            </li>
          ))}
        </ul>
      )}
      {camera.retry && (
        <p role="alert" className="flex flex-wrap items-center gap-2 text-sm text-rose-700">
          {t.photoUploadFailed[camera.problem ?? "portal"]}
          <button
            type="button"
            onClick={camera.retry}
            className="min-h-10 rounded-lg border border-rose-300 px-3 font-medium hover:bg-rose-50"
          >
            {t.photoTryAgain}
          </button>
        </p>
      )}
    </>
  );
}

export function CameraIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
    >
      <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
      <circle cx="12" cy="13.5" r="3.5" />
    </svg>
  );
}
