"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { finishMinigame, startMinigame } from "@/lib/actions/minigame";
import { minigameText } from "@/lib/text/minigame";
import type { UiLang } from "@/lib/i18n";

// Electron Catch: move a beaker along the bottom to catch what falls. Blue
// electrons are worth 1, gold photons 5; red radioactive blobs cost a life.
// Everything falls faster and more often the longer the round lasts, so a
// round is a minute or two for most students.

// The game is worked out on a fixed 360 x 480 board and scaled to fit.
const W = 360;
const H = 480;
const BEAKER_W = 58;
const BEAKER_H = 40;
const BEAKER_Y = H - BEAKER_H - 12;
const BEAKER_SPEED = 330; // board pixels a second, with the keyboard
const LIVES = 3;

type Kind = "electron" | "photon" | "hazard";
type Drop = { x: number; y: number; r: number; vy: number; kind: Kind; spin: number };
type Pop = { x: number; y: number; text: string; color: string; age: number };

type Phase =
  | { name: "intro"; error?: string }
  | { name: "starting" }
  | { name: "playing" }
  | { name: "over"; score: number; saved: "saving" | "saved" | { error: string } };

/**
 * The game when today's is unlocked (ready); otherwise whatever the page
 * passes as children - the locked or already-played card. Once Start has
 * been pressed the game stays, whatever the page says next.
 */
export function ElectronCatch({ lang, ready, children }: { lang: UiLang; ready: boolean; children?: ReactNode }) {
  const t = minigameText[lang];
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>({ name: "intro" });
  const [hud, setHud] = useState({ score: 0, lives: LIVES });
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [engaged, setEngaged] = useState(false);

  const start = async () => {
    setEngaged(true);
    setPhase({ name: "starting" });
    const result = await startMinigame();
    if (!result.ok) {
      setEngaged(false);
      setPhase({ name: "intro", error: result.error });
      router.refresh();
      return;
    }
    setHud({ score: 0, lives: LIVES });
    setPhase({ name: "playing" });
  };

  const onGameOver = useCallback(async (score: number) => {
    setPhase({ name: "over", score, saved: "saving" });
    const result = await finishMinigame(score);
    setPhase({ name: "over", score, saved: result.ok ? "saved" : { error: result.error } });
  }, []);

  useEffect(() => {
    if (phase.name !== "playing") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    return runGame(canvas, setHud, onGameOver);
  }, [phase.name, onGameOver]);

  if (!ready && !engaged) return <>{children}</>;

  return (
    <section className="rounded-2xl border border-sky-100 bg-white p-4 shadow-sm">
      {phase.name === "playing" || phase.name === "over" ? (
        <>
          <div className="mb-2 flex items-center justify-between px-1 text-sm font-semibold text-sky-950">
            <span>
              {t.score}: {phase.name === "over" ? phase.score : hud.score}
            </span>
            <span aria-label={`${t.lives}: ${hud.lives}`}>
              {"❤️".repeat(Math.max(0, hud.lives))}
              <span className="opacity-30">{"🤍".repeat(Math.max(0, LIVES - hud.lives))}</span>
            </span>
          </div>
          <div className="relative mx-auto w-full max-w-[360px]">
            <canvas
              ref={canvasRef}
              width={W}
              height={H}
              className="block w-full touch-none select-none rounded-xl"
              style={{ aspectRatio: `${W} / ${H}` }}
            />
            {phase.name === "over" && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-xl bg-slate-950/75 p-6 text-center text-white">
                <p className="text-2xl font-bold">{t.gameOver}</p>
                <p className="text-lg">{t.finalScore(phase.score)}</p>
                <p className="text-sm text-slate-200">
                  {phase.saved === "saving" ? t.saving : phase.saved === "saved" ? t.saved : phase.saved.error}
                </p>
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="p-2 text-center">
          <p className="text-4xl" aria-hidden>
            🧪
          </p>
          <h2 className="mt-2 text-lg font-semibold text-sky-950">{t.readyTitle}</h2>
          <p className="mt-1 text-sky-900">{t.readyBody}</p>
          <p className="mt-3 text-sm text-gray-600">{t.howTo}</p>
          <p className="mt-1 text-xs text-gray-500">{t.controls}</p>
          {phase.name === "intro" && phase.error && (
            <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{phase.error}</p>
          )}
          <button
            type="button"
            onClick={start}
            disabled={phase.name === "starting"}
            className="mt-5 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 px-8 py-3 text-lg font-semibold text-white shadow hover:from-sky-500 hover:to-indigo-500 disabled:opacity-50"
          >
            {phase.name === "starting" ? t.starting : t.start}
          </button>
        </div>
      )}
    </section>
  );
}

/**
 * Runs one round on the canvas until the last life is lost. Returns a
 * cleanup that stops the loop and removes the listeners, for when the
 * component goes away mid-round.
 */
function runGame(
  canvas: HTMLCanvasElement,
  setHud: (hud: { score: number; lives: number }) => void,
  onGameOver: (score: number) => void
): () => void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};

  let beakerX = W / 2;
  let targetX: number | null = null; // where a finger or mouse wants it
  const keys = { left: false, right: false };
  let drops: Drop[] = [];
  let pops: Pop[] = [];
  let score = 0;
  let lives = LIVES;
  let elapsed = 0;
  let untilSpawn = 0.6;
  let hurtFlash = 0;
  let last = performance.now();
  let frame = 0;
  let over = false;

  const stars = Array.from({ length: 40 }, () => ({
    x: Math.random() * W,
    y: Math.random() * H,
    r: Math.random() * 1.3 + 0.3,
  }));

  // --- input ---------------------------------------------------------------
  const boardX = (clientX: number) => {
    const rect = canvas.getBoundingClientRect();
    return ((clientX - rect.left) / rect.width) * W;
  };
  const onPointer = (e: PointerEvent) => {
    if (e.type === "pointerdown") canvas.setPointerCapture(e.pointerId);
    if (e.type === "pointermove" && e.pointerType !== "mouse" && e.buttons === 0) return;
    targetX = boardX(e.clientX);
  };
  const onKey = (e: KeyboardEvent) => {
    const down = e.type === "keydown";
    if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") keys.left = down;
    else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") keys.right = down;
    else return;
    e.preventDefault();
    if (down) targetX = null; // the keyboard takes over from the pointer
  };
  canvas.addEventListener("pointerdown", onPointer);
  canvas.addEventListener("pointermove", onPointer);
  window.addEventListener("keydown", onKey);
  window.addEventListener("keyup", onKey);

  // --- rules ---------------------------------------------------------------
  const spawn = () => {
    // Hazards grow from a fifth of drops to over a third as the round goes.
    const hazardShare = Math.min(0.38, 0.2 + elapsed / 300);
    const roll = Math.random();
    const kind: Kind = roll < hazardShare ? "hazard" : roll < hazardShare + 0.08 ? "photon" : "electron";
    const r = kind === "hazard" ? 13 : kind === "photon" ? 10 : 9;
    const speed = 120 + elapsed * 4.5 + Math.random() * 60;
    drops.push({ x: r + Math.random() * (W - 2 * r), y: -r, r, vy: speed, kind, spin: Math.random() * 6 });
  };

  const step = (dt: number) => {
    elapsed += dt;

    if (keys.left !== keys.right) beakerX += (keys.right ? 1 : -1) * BEAKER_SPEED * dt;
    else if (targetX !== null) beakerX += (targetX - beakerX) * Math.min(1, dt * 14);
    beakerX = Math.max(BEAKER_W / 2, Math.min(W - BEAKER_W / 2, beakerX));

    untilSpawn -= dt;
    if (untilSpawn <= 0) {
      spawn();
      untilSpawn = Math.max(0.28, 0.85 - elapsed * 0.009) * (0.7 + Math.random() * 0.6);
    }

    const left = beakerX - BEAKER_W / 2;
    const right = beakerX + BEAKER_W / 2;
    const kept: Drop[] = [];
    for (const d of drops) {
      d.y += d.vy * dt;
      d.spin += dt * 3;
      const caught = d.y + d.r >= BEAKER_Y + 6 && d.y - d.r <= BEAKER_Y + BEAKER_H && d.x >= left - d.r * 0.6 && d.x <= right + d.r * 0.6;
      if (caught) {
        if (d.kind === "hazard") {
          lives -= 1;
          hurtFlash = 0.35;
          pops.push({ x: d.x, y: BEAKER_Y - 8, text: "−1 ❤", color: "#fca5a5", age: 0 });
        } else {
          const gain = d.kind === "photon" ? 5 : 1;
          score += gain;
          pops.push({ x: d.x, y: BEAKER_Y - 8, text: `+${gain}`, color: d.kind === "photon" ? "#fde047" : "#7dd3fc", age: 0 });
        }
        setHud({ score, lives });
        continue;
      }
      if (d.y - d.r < H) kept.push(d);
    }
    drops = kept;
    pops = pops.filter((p) => (p.age += dt) < 0.8);
    hurtFlash = Math.max(0, hurtFlash - dt);

    if (lives <= 0 && !over) {
      over = true;
      onGameOver(score);
    }
  };

  // --- drawing -------------------------------------------------------------
  const draw = () => {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#0b1530");
    bg.addColorStop(1, "#1e1b4b");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "rgba(255,255,255,0.55)";
    for (const s of stars) {
      ctx.beginPath();
      ctx.arc(s.x, (s.y + elapsed * 12 * s.r) % H, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const d of drops) {
      if (d.kind === "electron") drawElectron(ctx, d);
      else if (d.kind === "photon") drawPhoton(ctx, d);
      else drawHazard(ctx, d);
    }

    drawBeaker(ctx, beakerX, elapsed);

    ctx.textAlign = "center";
    ctx.font = "bold 16px system-ui, sans-serif";
    for (const p of pops) {
      ctx.globalAlpha = 1 - p.age / 0.8;
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, p.x, p.y - p.age * 40);
    }
    ctx.globalAlpha = 1;

    if (hurtFlash > 0) {
      ctx.fillStyle = `rgba(239,68,68,${hurtFlash})`;
      ctx.fillRect(0, 0, W, H);
    }
  };

  const loop = (now: number) => {
    // Clamped, so a tab left in the background does not jump ahead on return.
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!over) step(dt);
    draw();
    if (!over) frame = requestAnimationFrame(loop);
  };
  frame = requestAnimationFrame(loop);

  return () => {
    cancelAnimationFrame(frame);
    canvas.removeEventListener("pointerdown", onPointer);
    canvas.removeEventListener("pointermove", onPointer);
    window.removeEventListener("keydown", onKey);
    window.removeEventListener("keyup", onKey);
  };
}

function drawElectron(ctx: CanvasRenderingContext2D, d: Drop) {
  const glow = ctx.createRadialGradient(d.x, d.y, 1, d.x, d.y, d.r * 2);
  glow.addColorStop(0, "rgba(125,211,252,0.9)");
  glow.addColorStop(1, "rgba(125,211,252,0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(d.x, d.y, d.r * 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#38bdf8";
  ctx.beginPath();
  ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#0c4a6e";
  ctx.font = "bold 10px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("e⁻", d.x, d.y + 0.5);
  ctx.textBaseline = "alphabetic";
}

function drawPhoton(ctx: CanvasRenderingContext2D, d: Drop) {
  ctx.save();
  ctx.translate(d.x, d.y);
  ctx.rotate(d.spin);
  ctx.fillStyle = "#facc15";
  ctx.shadowColor = "#fde047";
  ctx.shadowBlur = 12;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? d.r * 1.3 : d.r * 0.55;
    const a = (i * Math.PI) / 5;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawHazard(ctx: CanvasRenderingContext2D, d: Drop) {
  ctx.save();
  ctx.translate(d.x, d.y);
  ctx.rotate(d.spin * 0.5);
  ctx.fillStyle = "#ef4444";
  ctx.shadowColor = "#f87171";
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.arc(0, 0, d.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  // Three blades and a hub, a radiation warning sign in miniature.
  ctx.fillStyle = "#450a0a";
  for (let i = 0; i < 3; i++) {
    const a = (i * 2 * Math.PI) / 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, d.r * 0.8, a - 0.5, a + 0.5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = "#ef4444";
  ctx.beginPath();
  ctx.arc(0, 0, d.r * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#450a0a";
  ctx.beginPath();
  ctx.arc(0, 0, d.r * 0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBeaker(ctx: CanvasRenderingContext2D, x: number, time: number) {
  const left = x - BEAKER_W / 2;
  const top = BEAKER_Y;
  // Liquid, with a gentle slosh on its surface.
  const level = top + 16;
  ctx.fillStyle = "rgba(52,211,153,0.75)";
  ctx.beginPath();
  ctx.moveTo(left + 4, level + Math.sin(time * 4) * 1.5);
  ctx.quadraticCurveTo(x, level + Math.sin(time * 4 + 2) * 3, left + BEAKER_W - 4, level - Math.sin(time * 4) * 1.5);
  ctx.lineTo(left + BEAKER_W - 4, top + BEAKER_H - 4);
  ctx.lineTo(left + 4, top + BEAKER_H - 4);
  ctx.closePath();
  ctx.fill();
  // Glass.
  ctx.strokeStyle = "rgba(226,232,240,0.95)";
  ctx.lineWidth = 3;
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(left - 4, top);
  ctx.lineTo(left, top + 3);
  ctx.lineTo(left, top + BEAKER_H);
  ctx.lineTo(left + BEAKER_W, top + BEAKER_H);
  ctx.lineTo(left + BEAKER_W, top);
  ctx.stroke();
  // Graduation marks.
  ctx.lineWidth = 1.5;
  for (let i = 1; i <= 3; i++) {
    const y = top + (BEAKER_H * i) / 4;
    ctx.beginPath();
    ctx.moveTo(left + BEAKER_W - 12, y);
    ctx.lineTo(left + BEAKER_W - 3, y);
    ctx.stroke();
  }
}
