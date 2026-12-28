"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { saveDesign, showDesign } from "@/lib/actions/backgrounds";
import { SubmitButton } from "@/components/submit-button";
import { LookPreview } from "@/components/festive/backdrops";
import { type Cut, cutOutPicture } from "@/lib/picture-cutout";
import {
  DRAWN_PIECES,
  MAX_OWN_NAME,
  MAX_PICTURES,
  MOVES,
  type Days,
  type Design,
  type DesignSettings,
  type DesignState,
  type Move,
} from "@/lib/seasons";
import { showDay } from "./show-day";

const CUT_NOTE: Record<Cut, string> = {
  clear: "Clear background kept",
  removed: "Plain background removed",
  circle: "Cut into a circle",
  whole: "Kept whole",
};

type Picture = { url: string; /** Not saved yet. */ file?: File; cut?: Cut };

/** One design: a small picture of it, when it shows, how it moves, and the admin's own pictures. */
export function DesignCard({
  design,
  name,
  settings,
  normal,
  ownName,
  days,
  state,
  showing,
  today,
}: {
  design: Design;
  name: string;
  settings: DesignSettings;
  normal: "everyday" | "plain";
  ownName: string;
  /** The days it shows next, or now. */
  days: Days | null;
  state: DesignState | null;
  showing: boolean;
  today: string;
}) {
  const [result, save, pending] = useActionState(saveDesign.bind(null, design), {});
  // Every field is held here rather than left to the form: a form empties the
  // ones it holds after each save, a refused one included.
  const [move, setMove] = useState<Move>(settings.move);
  const [plain, setPlain] = useState(normal === "plain");
  const [on, setOn] = useState(settings.on);
  const [from, setFrom] = useState(days?.from ?? "");
  const [until, setUntil] = useState(days?.until ?? "");
  const [occasion, setOccasion] = useState(ownName);
  const [pictures, setPictures] = useState<Picture[]>(settings.pictures.map((url) => ({ url })));
  const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null);
  // When what is saved changes, the card shows that.
  const saved = JSON.stringify([settings, normal, ownName, days]);
  const [seen, setSeen] = useState(saved);
  if (seen !== saved) {
    setSeen(saved);
    setMove(settings.move);
    setPlain(normal === "plain");
    setOn(settings.on);
    setFrom(days?.from ?? "");
    setUntil(days?.until ?? "");
    setOccasion(ownName);
    setNote(null);
    setPictures(settings.pictures.map((url) => ({ url })));
  }
  const [cutOut, setCutOut] = useState(true);
  const [preparing, setPreparing] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const files = useRef<HTMLInputElement>(null);

  // The prepared pictures ride in a hidden file box, so the form sends them;
  // filled again after a save, which empties it.
  useEffect(() => {
    if (!files.current) return;
    const transfer = new DataTransfer();
    for (const p of pictures) if (p.file) transfer.items.add(p.file);
    files.current.files = transfer.files;
  }, [pictures, result]);

  const isEveryday = design === "everyday";
  const hidden = isEveryday && plain;

  async function add(list: FileList | null) {
    const picked = Array.from(list ?? []);
    if (picker.current) picker.current.value = "";
    if (picked.length === 0) return;
    const room = MAX_PICTURES - pictures.length;
    setPreparing(true);
    setNote(null);
    const ready: Picture[] = [];
    let failed = 0;
    for (const file of picked.slice(0, room)) {
      try {
        const made = await cutOutPicture(file, cutOut);
        ready.push({ url: URL.createObjectURL(made.file), ...made });
      } catch {
        failed++;
      }
    }
    setPictures((now) => [...now, ...ready]);
    setPreparing(false);
    if (failed) setNote({ text: `${failed} could not be opened. Use a PNG, JPEG or WebP picture.`, bad: true });
    else if (picked.length > room) setNote({ text: `Only ${MAX_PICTURES} pictures fit, so the rest were left out.`, bad: true });
    else setNote({ text: `${Array.from(new Set(ready.map((p) => CUT_NOTE[p.cut!]))).join(". ")}. Press Save to use ${ready.length === 1 ? "it" : "them"}.` });
  }

  const chip = showing
    ? { text: "Showing now", look: "bg-green-100 text-green-800" }
    : state === "off"
      ? { text: "Off", look: "bg-gray-100 text-gray-600" }
      : state === "undated"
        ? { text: "Needs dates", look: "bg-amber-100 text-amber-900" }
        : state === "next" && days
          ? { text: `From ${showDay(days.from)}`, look: "bg-sky-100 text-sky-800" }
          : null;
  const canShow = design !== "own" || settings.pictures.length > 0;

  return (
    <section className={`overflow-hidden rounded-xl border bg-white ${showing ? "border-green-400 ring-1 ring-green-400" : "border-gray-200"}`}>
      <LookPreview
        look={{ key: hidden ? "plain" : design, move, pictures: hidden ? [] : pictures.map((p) => p.url) }}
        className="h-36 border-b border-gray-200"
      />
      <div className="p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold text-gray-900">{name}</h2>
          {chip && <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${chip.look}`}>{chip.text}</span>}
        </div>

        <form action={save} className="flex flex-col gap-4 text-sm">
          {design === "own" && (
            <label className="block text-xs font-medium text-gray-700">
              Name of the occasion
              <input
                name="ownName"
                maxLength={MAX_OWN_NAME}
                value={occasion}
                onChange={(e) => setOccasion(e.target.value)}
                placeholder="e.g. School anniversary"
                className="mt-1 block w-full rounded-md border border-gray-300 px-2 py-2 text-sm font-normal"
              />
            </label>
          )}

          {isEveryday ? (
            <label className="block text-xs font-medium text-gray-700">
              On a day with no festival, show
              <select
                name="normal"
                value={plain ? "plain" : "everyday"}
                onChange={(e) => setPlain(e.target.value === "plain")}
                className="mt-1 block w-full rounded-md border border-gray-300 px-2 py-2 text-sm font-normal"
              >
                <option value="everyday">This design</option>
                <option value="plain">A plain page</option>
              </select>
            </label>
          ) : (
            <div>
              <label className="flex items-center gap-2 text-gray-800">
                <input type="checkbox" name="on" checked={on} onChange={(e) => setOn(e.target.checked)} className="h-4 w-4" />
                Show by itself on these days
              </label>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <label className="text-xs text-gray-500">
                  First day
                  <input
                    type="date"
                    name="from"
                    value={from}
                    onChange={(e) => setFrom(e.target.value)}
                    className="mt-1 block w-full min-w-0 rounded-md border border-gray-300 px-2 py-1.5 text-sm text-gray-900"
                  />
                </label>
                <label className="text-xs text-gray-500">
                  Last day
                  <input
                    type="date"
                    name="until"
                    min={today}
                    value={until}
                    onChange={(e) => setUntil(e.target.value)}
                    className="mt-1 block w-full min-w-0 rounded-md border border-gray-300 px-2 py-1.5 text-sm text-gray-900"
                  />
                </label>
              </div>
            </div>
          )}

          {/* Kept in the form when the page is plain, so nothing set here is lost. */}
          <div className={hidden ? "hidden" : "flex flex-col gap-4"}>
            <fieldset>
              <legend className="mb-1.5 text-xs font-medium text-gray-700">Movement</legend>
              <div className="flex flex-wrap gap-1.5">
                {(Object.keys(MOVES) as Move[]).map((m) => (
                  <label
                    key={m}
                    className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs has-focus-visible:ring-2 has-focus-visible:ring-sky-400 ${
                      m === move ? "border-sky-700 bg-sky-700 text-white" : "border-gray-300 bg-white text-gray-700 hover:border-sky-400"
                    }`}
                  >
                    <input type="radio" name="move" value={m} checked={m === move} onChange={() => setMove(m)} className="sr-only" />
                    {MOVES[m]}
                  </label>
                ))}
              </div>
            </fieldset>

            <div>
              <p className="text-xs font-medium text-gray-700">Your pictures</p>
              <p className="mt-0.5 text-xs text-gray-500">
                {pictures.length > 0
                  ? design === "own"
                    ? "These move across the page."
                    : `These move in place of the ${DRAWN_PIECES[design]}. Remove them all to bring those back.`
                  : design === "own"
                    ? "Upload the pictures that should move across the page."
                    : `Upload some to replace the ${DRAWN_PIECES[design]}.`}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {pictures.map((p, i) => (
                  <span key={p.url} className="relative h-14 w-14 rounded-lg border border-gray-200 bg-gray-50 p-1">
                    {/* eslint-disable-next-line @next/next/no-img-element -- a small square, or one not uploaded yet */}
                    <img src={p.url} alt={`Picture ${i + 1}`} className="h-full w-full object-contain" />
                    {!p.file && <input type="hidden" name="keep" value={p.url} />}
                    <button
                      type="button"
                      onClick={() => setPictures((now) => now.filter((x) => x.url !== p.url))}
                      aria-label={`Remove picture ${i + 1}`}
                      className="absolute -top-2 -right-2 flex h-6 w-6 items-center justify-center rounded-full border border-gray-300 bg-white text-xs text-gray-600 shadow-sm hover:text-red-600"
                    >
                      ✕
                    </button>
                  </span>
                ))}
                {pictures.length < MAX_PICTURES && (
                  <label className="flex h-14 cursor-pointer items-center justify-center rounded-lg border border-dashed border-gray-400 px-4 text-xs font-medium text-sky-700 hover:bg-sky-50 has-focus-visible:ring-2 has-focus-visible:ring-sky-400">
                    {preparing ? "Preparing…" : "+ Add pictures"}
                    <input
                      ref={picker}
                      type="file"
                      multiple
                      accept="image/png,image/jpeg,image/webp"
                      disabled={preparing}
                      onChange={(e) => add(e.target.files)}
                      className="sr-only"
                    />
                  </label>
                )}
              </div>
              <input ref={files} type="file" name="picture" multiple hidden />
              <label className="mt-2 flex items-center gap-2 text-xs text-gray-600">
                <input type="checkbox" checked={cutOut} onChange={(e) => setCutOut(e.target.checked)} />
                Take the background off new pictures
              </label>
              {note && <p className={`mt-1 text-xs ${note.bad ? "text-rose-700" : "text-gray-600"}`}>{note.text}</p>}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 border-t border-gray-100 pt-3">
            <button
              type="submit"
              disabled={pending || preparing}
              className="rounded-md bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700 disabled:opacity-50"
            >
              {pending ? "Saving…" : "Save"}
            </button>
            {canShow && !showing && (
              // Its own action: puts up what was last saved, without waiting for the days.
              <SubmitButton
                formAction={showDesign.bind(null, design)}
                pendingText="Saving…"
                className="rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
              >
                Show now
              </SubmitButton>
            )}
            {result.error && <p className="text-xs text-rose-700">{result.error}</p>}
            {result.success && <p className="text-xs text-green-700">{result.success}</p>}
          </div>
        </form>
      </div>
    </section>
  );
}
