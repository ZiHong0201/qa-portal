"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { BetaBadge } from "@/components/beta-badge";
import { ChoiceText, QuestionText } from "@/components/question-text";
import { useUiLang } from "@/components/ui-language";
import { submitWrittenAnswers, type SentAnswer } from "@/lib/actions/submissions";
import { AiNotice } from "@/lib/ai-notice";
import { answerWith, MAX_ANSWER_PHOTOS } from "@/lib/answer-photos";
import { pickBody, pickChoice, type QuestionLanguage } from "@/lib/bilingual";
import { blockingHandlers, useIntegrityTracker } from "@/lib/integrity";
import { setsText } from "@/lib/text/sets";
import { useWrittenDraft } from "@/lib/written-draft";
import { CameraIcon, PhotoStrip, useAnswerPhotos } from "./answer-photos";
import type { FlashcardQuestion } from "./flashcard-deck";
import { PhotoExample } from "./photo-example";
import { PictureViewer, QuestionPicture } from "./question-picture";
import { type CheckedPart, SendCheck } from "./send-check";

const partDomId = (id: string) => `part-${id}`;

/**
 * A written question on one page, the way the paper prints it: the intro and
 * diagram once, then every part, then one Send for all of them.
 *
 * Answering on paper and taking a photo is what students are asked to do, as
 * in the exam; one photo holds every part. Typing is there for a part, or the
 * whole question, when they would rather. Parts can be sent on different days.
 *
 * On a tablet or computer the intro and diagram stay beside the parts.
 */
export function WrittenQuestion({
  number,
  parts,
  studentId,
  language,
  languageSwitch,
  onSent,
  onSendingChange,
}: {
  /** Its place in the set. */
  number: number;
  /** All the parts of one structured question, or a question on its own. */
  parts: FlashcardQuestion[];
  studentId: string;
  language: QuestionLanguage;
  languageSwitch?: ReactNode;
  onSent: (sent: Record<string, SentAnswer>) => void;
  /** Holds the deck's own buttons until the answers have landed. */
  onSendingChange: (sending: boolean) => void;
}) {
  const t = setsText[useUiLang()];
  const key = parts[0].stem?.id ?? parts[0].id;
  const stem = parts[0].stem;
  const alone = parts.length === 1;
  const { draft, change, saved } = useWrittenDraft(studentId, key);
  const { read, countPaste } = useIntegrityTracker(key);

  const open = parts.filter((p) => !p.submission);
  // A one-mark question on its own is a word to fill in: paper would be more work.
  const onPaper = !!stem || parts.some((p) => p.answerMode !== "TEXT" || p.points > 1);

  const [opened, setOpened] = useState<string[]>([]);
  const [checking, setChecking] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPicture, setShowPicture] = useState(false);

  const camera = useAnswerPhotos({
    questionId: (open[0] ?? parts[0]).id,
    photos: draft.photos,
    onAdd: (url) => {
      setError(null);
      change((d) => ({ ...d, photos: [...d.photos, url] }));
    },
    onRemove: (url) => change((d) => ({ ...d, photos: d.photos.filter((p) => p !== url) })),
  });
  const uploading = camera.progress !== null;

  useEffect(() => {
    onSendingChange(sending || uploading);
    return () => onSendingChange(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sending, uploading]);

  // The pet in the corner moves up, off this page's own bar (globals.css).
  const hasBar = open.length > 0;
  useEffect(() => {
    if (!hasBar) return;
    document.documentElement.dataset.answerBar = "";
    return () => {
      delete document.documentElement.dataset.answerBar;
    };
  }, [hasBar]);

  const textOf = (p: FlashcardQuestion) => draft.texts[p.id] ?? "";
  const stateOf = (p: FlashcardQuestion): CheckedPart["state"] => {
    const mode = p.answerMode ?? "TEXT";
    const typed = textOf(p).trim().length > 0;
    const uses = answerWith(mode, textOf(p), draft.photos.length > 0);
    if (uses) return uses.text ? "typed" : "paper";
    if (mode === "PHOTO") return "needsPhoto";
    if (mode === "BOTH" && typed) return "needsPhoto";
    if (mode === "BOTH" && draft.photos.length > 0) return "needsText";
    return "empty";
  };
  const checked: CheckedPart[] = open.map((p) => ({
    id: p.id,
    label: p.partLabel ?? t.questionN(number),
    state: stateOf(p),
  }));
  const ready = checked.filter((p) => p.state === "typed" || p.state === "paper").length;
  const started = draft.photos.length > 0 || open.some((p) => textOf(p).trim());

  async function send(ids: string[]) {
    setSending(true);
    setError(null);
    try {
      const result = await submitWrittenAnswers({
        answers: open
          .filter((p) => ids.includes(p.id))
          .map((p) => ({ questionId: p.id, text: textOf(p), paper: draft.photos.length > 0 })),
        photoUrls: draft.photos,
        signals: { ...read() },
      });
      if ("error" in result) {
        setError(result.error);
        return;
      }
      // Only now that they are on the server: until then the draft is the
      // student's only copy.
      const { sent } = result;
      const usedPhotos = new Set(Object.values(sent).flatMap((s) => s.photos));
      change((d) => ({
        ...d,
        texts: Object.fromEntries(Object.entries(d.texts).filter(([id]) => !sent[id])),
        photos: d.photos.filter((url) => !usedPhotos.has(url)),
      }));
      setChecking(false);
      onSent(sent);
    } catch {
      // No connection, or the page is older than the portal.
      setError(t.sendFailed);
    } finally {
      setSending(false);
    }
  }

  function pressSend() {
    setError(null);
    if (ready === 0) setError(onPaper ? t.nothingYetToSend : t.enterAnswer);
    else if (alone) void send([parts[0].id]);
    else setChecking(true);
  }

  function goTo(id: string) {
    setChecking(false);
    const part = open.find((p) => p.id === id);
    if (part && part.answerMode !== "PHOTO") setOpened((o) => [...o, id]);
    // After the box has been drawn.
    setTimeout(() => {
      const el = document.getElementById(partDomId(id));
      el?.scrollIntoView({ block: "center" });
      el?.querySelector("textarea")?.focus({ preventScroll: true });
    }, 50);
  }

  const boxShown = (p: FlashcardQuestion) =>
    p.answerMode !== "PHOTO" &&
    (!onPaper || draft.typing || p.answerMode === "BOTH" || opened.includes(p.id) || textOf(p) !== "");
  const canType = open.some((p) => p.answerMode !== "PHOTO");

  const marks = parts.reduce((sum, p) => sum + p.points, 0);
  const allMarked = parts.every((p) => p.submission && p.submission.status !== "PENDING");
  const got = parts.reduce((sum, p) => sum + (p.submission?.pointsAwarded ?? 0), 0);
  // Photos that hold more than one part are shown once, above the parts.
  const uses = new Map<string, number>();
  for (const url of parts.flatMap((p) => p.submission?.photos ?? [])) uses.set(url, (uses.get(url) ?? 0) + 1);
  const sharedPhotos = [...uses].filter(([, n]) => n > 1).map(([url]) => url);

  const header = (
    <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
      <h2 className="text-lg font-bold text-sky-950">{t.questionN(number)}</h2>
      {stem && <BetaBadge title={t.betaHint} />}
      <span className="ml-auto text-sm text-gray-600">
        {allMarked ? <MarkPill got={got} of={marks} /> : t.marksN(marks)}
      </span>
      {languageSwitch}
    </div>
  );

  return (
    <div
      className={
        stem
          ? "animate-card-enter md:grid md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:items-start md:gap-5"
          : "animate-card-enter mx-auto max-w-2xl"
      }
      {...blockingHandlers(countPaste)}
    >
      {stem && (
        <section
          aria-label={t.questionN(number)}
          className="mb-3 rounded-xl border border-sky-100 bg-white p-4 shadow-sm select-none md:sticky md:top-20 md:mb-0 md:max-h-[calc(100svh-6rem)] md:overflow-y-auto"
        >
          {header}
          {stem.body && <QuestionText text={pickBody(stem.body, language)} className="mb-3 text-gray-900" />}
          {stem.diagramUrl && <QuestionPicture src={stem.diagramUrl} alt={t.diagramAlt} />}
        </section>
      )}

      <div className="min-w-0">
        {hasBar && onPaper && (
          <section className="mb-3 rounded-xl border-2 border-sky-300 bg-sky-50 p-4">
            {!stem && header}
            <h3 className="font-semibold text-sky-950">
              <span className="mr-2 inline-block rounded-full bg-emerald-100 px-2.5 py-0.5 align-middle text-xs font-semibold text-emerald-800">
                {t.recommended}
              </span>
              {t.paperTitle}
            </h3>
            <p className="mt-1 mb-3 text-sm text-gray-700">
              {alone ? t.paperHelpOne(MAX_ANSWER_PHOTOS) : t.paperHelp(MAX_ANSWER_PHOTOS)}
            </p>
            {/* Until the first photo is taken: after that it is theirs to look at. */}
            {draft.photos.length === 0 && <PhotoExample alone={alone} />}
            <div className="flex flex-col gap-2">
              <PhotoStrip photos={draft.photos} camera={camera} />
              {!camera.full && (
                <button
                  type="button"
                  onClick={camera.take}
                  disabled={uploading || sending}
                  className={`flex min-h-12 items-center justify-center gap-2 rounded-lg px-4 font-semibold disabled:opacity-60 ${
                    draft.photos.length === 0
                      ? "bg-sky-600 text-white hover:bg-sky-700"
                      : "border border-sky-300 bg-white text-sky-700 hover:bg-sky-100"
                  }`}
                >
                  <CameraIcon />
                  {camera.progress !== null
                    ? t.uploadingPhoto(camera.progress)
                    : draft.photos.length === 0
                      ? t.takeAnswerPhoto
                      : t.addAnotherPhoto}
                </button>
              )}
              {/* A computer has no camera to hold over the page. */}
              <p className="hidden text-sm text-gray-700 lg:block pointer-coarse:hidden">{t.onComputer}</p>
            </div>
            {canType && (
              <button
                type="button"
                onClick={() => {
                  setOpened([]);
                  change((d) => ({ ...d, typing: !d.typing }));
                }}
                className="mt-1 min-h-10 text-sm font-medium text-sky-700 hover:underline"
              >
                {draft.typing ? t.paperInstead : t.typeInstead}
              </button>
            )}
          </section>
        )}

        {sharedPhotos.length > 0 && (
          <section className="mb-3 rounded-xl border border-sky-100 bg-white p-4 shadow-sm">
            <p className="mb-2 text-sm font-semibold text-sky-800">{t.yourPaper}</p>
            <SentPhotos urls={sharedPhotos} />
          </section>
        )}

        <section className="rounded-xl border border-sky-100 bg-white px-4 shadow-sm">
          {!stem && !(hasBar && onPaper) && <div className="pt-4">{header}</div>}
          <ul className="divide-y divide-sky-100">
            {parts.map((p, i) => (
              <li key={p.id} id={partDomId(p.id)} className="scroll-mt-20 py-4">
                {(p.partLabel || p.submission) && (
                  <div className="mb-1 flex items-center justify-between gap-3">
                    <span className="font-bold text-sky-800">{p.partLabel}</span>
                    {!p.submission ? (
                      <span className="text-sm text-gray-600">{t.marksN(p.points)}</span>
                    ) : p.submission.status === "PENDING" ? (
                      <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-semibold text-sky-800">
                        {t.waitingForTeacher}
                      </span>
                    ) : (
                      <MarkPill got={p.submission.pointsAwarded} of={p.points} />
                    )}
                  </div>
                )}
                {/* The question can't be selected or copied, so it can't be
                    pasted into a chatbot either. A speed bump, no more. */}
                <QuestionText text={pickBody(p.body, language)} className="font-medium text-gray-900 select-none">
                  {/* Still here for AI agents, which read the page rather than the clipboard. */}
                  <AiNotice />
                </QuestionText>
                {/* Parts in a row often share one picture: shown at the first. */}
                {p.diagramUrl && p.diagramUrl !== parts[i - 1]?.diagramUrl && (
                  <QuestionPicture src={p.diagramUrl} alt={t.diagramAlt} className="mt-3" />
                )}
                {p.submission ? (
                  <PartResult part={p} language={language} shared={sharedPhotos} />
                ) : boxShown(p) ? (
                  <textarea
                    aria-label={`${p.partLabel ?? ""} ${t.pickHere}`.trim()}
                    value={textOf(p)}
                    onChange={(e) => {
                      const text = e.target.value;
                      setError(null);
                      change((d) => ({ ...d, texts: { ...d.texts, [p.id]: text } }));
                    }}
                    disabled={sending}
                    rows={Math.min(10, Math.max(2, p.points + 1))}
                    autoComplete="off"
                    spellCheck={false}
                    placeholder={p.answerMode === "BOTH" ? t.typeFinalAnswer : t.typeYourAnswer}
                    className="mt-3 block w-full resize-y rounded-lg border border-sky-200 bg-white px-3 py-2.5 text-gray-900 outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-200"
                  />
                ) : p.answerMode === "PHOTO" ? (
                  !alone && <p className="mt-2 text-sm text-gray-600">{t.paperOnly}</p>
                ) : (
                  !alone && (
                    <button
                      type="button"
                      onClick={() => goTo(p.id)}
                      className="mt-1 min-h-10 text-sm font-medium text-sky-700 hover:underline"
                    >
                      {t.typeThisPart}
                    </button>
                  )
                )}
              </li>
            ))}
          </ul>
        </section>

        {hasBar && (
          <div className="answer-bar z-20 mt-3 rounded-xl border border-sky-200 bg-white p-2.5 shadow-lg">
            {error && !checking && (
              <p role="alert" className="mb-2 rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700">
                {error}
              </p>
            )}
            <div className="flex items-center gap-2.5">
              {stem?.diagramUrl && (
                <button
                  type="button"
                  onClick={() => setShowPicture(true)}
                  className="min-h-11 shrink-0 rounded-lg border border-sky-200 px-3 text-sm font-medium text-sky-700 hover:bg-sky-50 md:hidden"
                >
                  {t.diagram}
                </button>
              )}
              <p
                className={`min-w-0 flex-1 text-sm leading-tight font-semibold text-gray-900 ${
                  // No room beside both buttons on a phone.
                  onPaper && !started ? "max-md:hidden" : ""
                }`}
                aria-live="polite"
              >
                {onPaper && !started ? t.doneWriting : !alone && t.partsReady(ready, open.length)}
                {started && saved && (
                  <span className="block text-xs font-normal text-gray-600">{t.savedHere}</span>
                )}
              </p>
              {onPaper && !started ? (
                <button
                  type="button"
                  onClick={camera.take}
                  disabled={uploading}
                  className="ml-auto flex min-h-11 shrink-0 items-center gap-2 rounded-lg bg-sky-600 px-4 font-semibold whitespace-nowrap text-white hover:bg-sky-700 disabled:opacity-60"
                >
                  <CameraIcon />
                  {camera.progress !== null ? t.uploadingPhoto(camera.progress) : t.takePhoto}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={pressSend}
                  disabled={sending || uploading}
                  className="ml-auto min-h-11 shrink-0 rounded-lg bg-sky-600 px-4 font-semibold whitespace-nowrap text-white hover:bg-sky-700 disabled:opacity-60"
                >
                  {uploading ? t.uploadingPhoto(camera.progress!) : sending ? t.sending : alone ? t.submitAnswer : t.checkAndSend}
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {camera.dialogs}
      {checking && (
        <SendCheck
          title={t.sendTitle(number)}
          parts={checked}
          pages={draft.photos.length}
          sending={sending}
          error={error}
          onGoTo={goTo}
          onSend={(ids) => void send(ids)}
          onClose={() => {
            setChecking(false);
            setError(null);
          }}
        />
      )}
      {showPicture &&
        stem?.diagramUrl &&
        createPortal(
          <PictureViewer src={stem.diagramUrl} alt={t.diagramAlt} onClose={() => setShowPicture(false)} />,
          document.body
        )}
    </div>
  );
}

/** A sent part: what the student answered, then the mark, comment and model answer once there is one. */
function PartResult({
  part,
  language,
  shared,
}: {
  part: FlashcardQuestion;
  language: QuestionLanguage;
  /** Photos already shown above the parts. */
  shared: string[];
}) {
  const t = setsText[useUiLang()];
  const s = part.submission!;
  const marked = s.status !== "PENDING";
  const photos = s.photos ?? [];
  const own = photos.filter((url) => !shared.includes(url));
  const correct = part.correctAnswerText && pickChoice(part.correctAnswerText, language);
  const explanation = part.explanation && pickBody(part.explanation, language);
  return (
    <div className="mt-3 flex flex-col gap-3">
      <div>
        <p className="text-xs font-semibold text-gray-600">{t.yourAnswer}</p>
        {s.answerText && <p className="whitespace-pre-wrap text-gray-900">{s.answerText}</p>}
        {own.length > 0 && (
          <div className="mt-1">
            <SentPhotos urls={own} />
          </div>
        )}
        {own.length === 0 && photos.length > 0 && <p className="text-sm text-gray-700">{t.onYourPaper}</p>}
        {!s.answerText && photos.length === 0 && <p className="text-sm text-gray-600">{t.photosRemoved}</p>}
      </div>
      {marked && (
        <>
          {s.teacherComment && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950">
              <p className="mb-0.5 text-xs font-semibold text-amber-800">{s.byAi ? t.comment : t.teacherComment}</p>
              <p className="whitespace-pre-wrap">{s.teacherComment}</p>
            </div>
          )}
          {s.byAi && <p className="text-xs text-gray-600">{t.byAi}</p>}
          {(correct || explanation) && (
            <div className="rounded-lg bg-sky-50 px-3 py-2 text-sm text-gray-900">
              <p className="mb-0.5 text-xs font-semibold text-sky-800">{t.modelAnswer}</p>
              {correct && <ChoiceText text={correct} />}
              {explanation && <QuestionText text={explanation} />}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function SentPhotos({ urls }: { urls: string[] }) {
  const t = setsText[useUiLang()];
  return (
    <div className="flex flex-wrap gap-2">
      {urls.map((url, i) => (
        <a key={url} href={url} target="_blank" rel="noreferrer">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={url}
            alt={t.photoAlt(i + 1)}
            className="h-32 w-auto max-w-40 rounded-md border border-sky-200 bg-[#fff] object-contain"
          />
        </a>
      ))}
    </div>
  );
}

function MarkPill({ got, of }: { got: number; of: number }) {
  const t = setsText[useUiLang()];
  return (
    <span
      className={`rounded-full border px-2.5 py-0.5 text-sm font-bold ${
        got > 0 ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-rose-200 bg-rose-50 text-rose-700"
      }`}
    >
      {t.marksOf(got, of)}
    </span>
  );
}
