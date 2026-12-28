"use client";

import { useEffect, useRef, useState } from "react";
import { isUsableQuad, turnQuad, wholeQuad, type Point, type Quad } from "@/lib/photo-scan";
import { findPage, makeScan, openPhoto, turnPhoto } from "@/lib/photo-scan-canvas";
import { useUiLang } from "@/components/ui-language";
import { setsText } from "@/lib/text/sets";

type Work = {
  photo: HTMLCanvasElement;
  corners: Quad;
  darker: boolean;
  /** False when the page's edges weren't found, so the whole photo is kept. */
  found: boolean;
};

/** Lets the screen draw "Cropping…" before the phone gets busy. */
const nextFrame = () => new Promise((resolve) => setTimeout(resolve, 30));

const SMALL = "rounded-full bg-white/15 px-4 py-2.5 text-sm font-medium text-white hover:bg-white/25 disabled:opacity-40";
const MAIN = "flex-1 rounded-xl bg-sky-600 px-4 py-3.5 font-semibold text-white hover:bg-sky-500 disabled:opacity-40";
const OTHER = "flex-1 rounded-xl bg-white/15 px-4 py-3.5 font-semibold text-white hover:bg-white/25";

/**
 * The photo a student just took, cropped to the page and black on white, for
 * them to check before it is sent: a line of working cut off, or too faint to
 * read, would cost marks. They can move the corners, turn it, make the
 * writing darker, or take it again. Fills the screen on every device.
 */
export function PhotoCheck({
  file,
  onUse,
  onRetake,
  onClose,
}: {
  file: File;
  onUse: (scan: Blob) => void;
  onRetake: (file: File) => void;
  onClose: () => void;
}) {
  const t = setsText[useUiLang()];
  const dialogRef = useRef<HTMLDialogElement>(null);
  const retakeRef = useRef<HTMLInputElement>(null);
  const [work, setWork] = useState<Work | null>(null);
  const [scan, setScan] = useState<{ blob: Blob; url: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const [cropping, setCropping] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  useEffect(() => {
    let current = true;
    (async () => {
      const photo = await openPhoto(file);
      await nextFrame();
      if (!current) return;
      const page = findPage(photo);
      setWork({
        photo,
        corners: page ?? wholeQuad(photo.width, photo.height),
        darker: false,
        found: page !== null,
      });
    })().catch(() => current && setFailed(true));
    return () => {
      current = false;
    };
  }, [file]);

  useEffect(() => {
    if (!work) return;
    let current = true;
    let url: string | null = null;
    (async () => {
      await nextFrame();
      if (!current) return;
      const blob = await makeScan(work.photo, work.corners, work.darker);
      if (!current) return;
      url = URL.createObjectURL(blob);
      setScan({ blob, url });
    })().catch(() => current && setFailed(true));
    return () => {
      current = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [work]);

  function change(next: Partial<Work>) {
    if (!work) return;
    setScan(null);
    setWork({ ...work, ...next });
  }

  return (
    <dialog
      ref={dialogRef}
      aria-label={cropping ? t.photoCropTitle : t.photoCheckTitle}
      onCancel={(e) => {
        // Escape, or Back on Android: out of the crop first, then out of the photo.
        e.preventDefault();
        if (cropping) setCropping(false);
        else onClose();
      }}
      className="m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden bg-black p-0 text-white"
    >
      <div className="mx-auto flex h-full max-w-3xl flex-col gap-3 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]">
        {cropping && work ? (
          <CropEditor
            photo={work.photo}
            corners={work.corners}
            onCancel={() => setCropping(false)}
            onDone={(corners) => {
              setCropping(false);
              change({ corners, found: true });
            }}
          />
        ) : (
          <>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold">{t.photoCheckTitle}</h2>
                <p className="text-sm text-white/80">
                  {work && !work.found && <>{t.photoNoPage} </>}
                  {t.photoCheckHelp}
                </p>
              </div>
              <button type="button" onClick={onClose} aria-label={t.close} className={`${SMALL} shrink-0 px-3.5`}>
                ✕
              </button>
            </div>

            <div className="flex min-h-0 flex-1 items-center justify-center" aria-live="polite">
              {failed ? (
                <p className="max-w-xs text-center">{t.photoUnreadable}</p>
              ) : scan ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={scan.url} alt={t.photoCheckTitle} className="max-h-full max-w-full rounded-md object-contain" />
              ) : (
                <p className="animate-pulse">{t.photoCleaning}</p>
              )}
            </div>

            {!failed && (
              <div className="flex flex-wrap justify-center gap-2">
                <button type="button" disabled={!scan} onClick={() => setCropping(true)} className={SMALL}>
                  {t.photoFixCrop}
                </button>
                <button
                  type="button"
                  disabled={!scan}
                  onClick={() =>
                    work && change({ photo: turnPhoto(work.photo), corners: turnQuad(work.corners, work.photo.height) })
                  }
                  className={SMALL}
                >
                  {t.photoTurn}
                </button>
                <button
                  type="button"
                  disabled={!scan}
                  aria-pressed={work?.darker ?? false}
                  onClick={() => work && change({ darker: !work.darker })}
                  className={`${SMALL} ${work?.darker ? "ring-2 ring-white" : ""}`}
                >
                  {t.photoDarker}
                </button>
              </div>
            )}
            <div className="flex gap-3">
              <button type="button" onClick={() => retakeRef.current?.click()} className={OTHER}>
                {t.photoRetake}
              </button>
              {/* Its own input: while this is open, everything behind it is switched off. */}
              <input
                ref={retakeRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const next = e.target.files?.[0];
                  e.target.value = "";
                  if (next) onRetake(next);
                }}
              />
              {!failed && (
                <button type="button" disabled={!scan} onClick={() => scan && onUse(scan.blob)} className={MAIN}>
                  {t.photoUse}
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </dialog>
  );
}

/** Half the side of the part of the photo shown enlarged under a finger. */
const LOUPE = 56;

/** The photo as taken, with a dot on each corner of the page to drag. */
function CropEditor({
  photo,
  corners,
  onDone,
  onCancel,
}: {
  photo: HTMLCanvasElement;
  corners: Quad;
  onDone: (corners: Quad) => void;
  onCancel: () => void;
}) {
  const t = setsText[useUiLang()];
  const boxRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<HTMLCanvasElement>(null);
  const loupeRef = useRef<HTMLCanvasElement>(null);
  const [quad, setQuad] = useState(corners);
  /** Screen pixels for each photo pixel; 0 until the space is measured. */
  const [scale, setScale] = useState(0);
  const [held, setHeld] = useState<{ corner: number; dx: number; dy: number } | null>(null);
  const usable = isUsableQuad(quad, photo.width, photo.height);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    // Room is left all round, so a dot at the photo's own edge can be reached.
    const measure = () =>
      setScale(Math.max(0.01, Math.min((box.clientWidth - 40) / photo.width, (box.clientHeight - 40) / photo.height)));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    return () => observer.disconnect();
  }, [photo]);

  const [width, height] = [photo.width * scale, photo.height * scale];
  useEffect(() => {
    const view = viewRef.current;
    if (!view || !scale) return;
    const sharp = Math.min(2, window.devicePixelRatio || 1);
    view.width = Math.round(width * sharp);
    view.height = Math.round(height * sharp);
    view.getContext("2d")?.drawImage(photo, 0, 0, view.width, view.height);
  }, [photo, scale, width, height]);

  // What the finger covers, enlarged in a top corner.
  useEffect(() => {
    const loupe = loupeRef.current;
    const ctx = loupe?.getContext("2d");
    if (!held || !loupe || !ctx) return;
    const [x, y] = quad[held.corner];
    const reach = 32 / scale;
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, loupe.width, loupe.height);
    ctx.drawImage(photo, x - reach, y - reach, 2 * reach, 2 * reach, 0, 0, loupe.width, loupe.height);
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(LOUPE * 2, LOUPE * 2 - 32);
    ctx.lineTo(LOUPE * 2, LOUPE * 2 + 32);
    ctx.moveTo(LOUPE * 2 - 32, LOUPE * 2);
    ctx.lineTo(LOUPE * 2 + 32, LOUPE * 2);
    ctx.stroke();
  }, [held, quad, photo, scale]);

  function move(corner: number, x: number, y: number) {
    const to: Point = [Math.min(photo.width, Math.max(0, x)), Math.min(photo.height, Math.max(0, y))];
    setQuad((q) => q.map((p, i) => (i === corner ? to : p)) as Quad);
  }

  const at = (e: React.PointerEvent): Point => {
    const box = viewRef.current!.getBoundingClientRect();
    return [(e.clientX - box.left) / scale, (e.clientY - box.top) / scale];
  };

  return (
    <>
      <div>
        <h2 className="text-lg font-semibold">{t.photoCropTitle}</h2>
        <p className="text-sm text-white/80" aria-live="polite">
          {usable ? t.photoCropHelp : t.photoCropCrossed}
        </p>
      </div>

      <div
        ref={boxRef}
        className="relative flex min-h-0 flex-1 touch-none items-center justify-center select-none"
        onPointerDown={(e) => {
          if (!scale) return;
          // The nearest dot, from anywhere close to it: a fingertip is wide.
          const [x, y] = at(e);
          const away = quad.map((p) => Math.hypot(p[0] - x, p[1] - y) * scale);
          const corner = away.indexOf(Math.min(...away));
          if (away[corner] > 64) return;
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          setHeld({ corner, dx: quad[corner][0] - x, dy: quad[corner][1] - y });
        }}
        onPointerMove={(e) => {
          if (!held) return;
          const [x, y] = at(e);
          move(held.corner, x + held.dx, y + held.dy);
        }}
        onPointerUp={() => setHeld(null)}
        onPointerCancel={() => setHeld(null)}
      >
        <div className="relative" style={{ width, height }}>
          <canvas ref={viewRef} className="h-full w-full" />
          <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible">
            <polygon
              points={quad.map(([x, y]) => `${x * scale},${y * scale}`).join(" ")}
              fill="rgb(56 189 248 / 0.15)"
              stroke={usable ? "#38bdf8" : "#fb7185"}
              strokeWidth={3}
            />
          </svg>
          {quad.map(([x, y], i) => (
            <button
              key={i}
              type="button"
              aria-label={t.photoCorner(i)}
              onKeyDown={(e) => {
                const step = Math.max(photo.width, photo.height) / 100;
                const by = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
                if (!by) return;
                e.preventDefault();
                move(i, x + by[0], y + by[1]);
              }}
              style={{ left: x * scale, top: y * scale }}
              className="absolute h-7 w-7 -translate-x-1/2 -translate-y-1/2 cursor-grab touch-none rounded-full border-[3px] border-white bg-sky-500/70 shadow"
            />
          ))}
        </div>
        <canvas
          ref={loupeRef}
          width={LOUPE * 4}
          height={LOUPE * 4}
          aria-hidden
          // On the side away from the finger.
          className={`pointer-events-none absolute top-0 h-28 w-28 rounded-full border-2 border-white ${
            held ? "" : "hidden"
          } ${held && quad[held.corner][0] < photo.width / 2 ? "right-0" : "left-0"}`}
        />
      </div>

      <div className="flex justify-center">
        <button type="button" onClick={() => setQuad(wholeQuad(photo.width, photo.height))} className={SMALL}>
          {t.photoWhole}
        </button>
      </div>
      <div className="flex gap-3">
        <button type="button" onClick={onCancel} className={OTHER}>
          {t.photoCropCancel}
        </button>
        <button type="button" disabled={!usable} onClick={() => onDone(quad)} className={MAIN}>
          {t.photoCropDone}
        </button>
      </div>
    </>
  );
}
