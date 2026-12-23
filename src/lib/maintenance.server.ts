import { prisma } from "@/lib/prisma";
import {
  MAINTENANCE_END_KEY,
  MAINTENANCE_MODE_KEY,
  MAINTENANCE_REASON_KEY,
  MAINTENANCE_START_KEY,
  MAINTENANCE_UNTIL_KEY,
  cleanMaintenanceReason,
  forcedOnByEnv,
  switchedOn,
  toMaintenanceUntil,
} from "@/lib/maintenance";

export type MaintenanceWindow = { start: Date; end: Date };

export type MaintenanceState = {
  on: boolean;
  /** The expected-back text, for formatMaintenanceUntil. */
  until: string | null;
  /** Why, as the super admin typed it; null shows the usual message. */
  reason: string | null;
  /** On because of the Vercel variable, which the switch cannot turn off. */
  forcedByEnv: boolean;
  /** The super admin's switch, on its own. */
  switchOn: boolean;
  /** The one-off window, if one is set and has not yet ended. */
  window: MaintenanceWindow | null;
  /** On because the window is open now. */
  inWindow: boolean;
};

type Saved = {
  switchOn: boolean;
  until: string | null;
  reason: string | null;
  window: MaintenanceWindow | null;
};

// The proxy asks on every page it handles, and the database is a region away,
// so the saved values are kept for a short while per server instance. A change
// takes up to this long to reach every instance; the one that saved it is
// cleared at once (forgetMaintenanceState). The window is still compared with
// the clock on every request, so it opens and closes on time.
const KEEP_MS = 20_000;
let kept: { saved: Saved; at: number } | null = null;

export function forgetMaintenanceState() {
  kept = null;
}

function dateOf(value: string | null): Date | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

async function readSaved(): Promise<Saved> {
  const rows = await prisma.portalSetting.findMany({
    where: {
      key: {
        in: [
          MAINTENANCE_MODE_KEY,
          MAINTENANCE_UNTIL_KEY,
          MAINTENANCE_REASON_KEY,
          MAINTENANCE_START_KEY,
          MAINTENANCE_END_KEY,
        ],
      },
    },
  });
  const value = (key: string) => rows.find((r) => r.key === key)?.value?.trim() || null;
  const start = dateOf(value(MAINTENANCE_START_KEY));
  const end = dateOf(value(MAINTENANCE_END_KEY));
  return {
    switchOn: switchedOn(value(MAINTENANCE_MODE_KEY)),
    until: value(MAINTENANCE_UNTIL_KEY),
    reason: cleanMaintenanceReason(value(MAINTENANCE_REASON_KEY)),
    window: start && end && end > start ? { start, end } : null,
  };
}

function stateOf(saved: Saved, now: Date): MaintenanceState {
  const window = saved.window && saved.window.end > now ? saved.window : null;
  const inWindow = !!window && window.start <= now;
  return {
    on: saved.switchOn || inWindow,
    // The switch's own text if given, else the window's end while it is open.
    until: saved.until ?? (inWindow && window ? toMaintenanceUntil(window.end) : null),
    reason: saved.reason,
    forcedByEnv: false,
    switchOn: saved.switchOn,
    window,
    inWindow,
  };
}

/**
 * Whether the portal is under maintenance. The Vercel variable wins, so the
 * notice can be put up while the database is down; otherwise the super
 * admin's switch, or the one-off window while it is open. If the database
 * cannot be read, the last values stand, else the portal stays open.
 */
export async function getMaintenanceState(now: Date = new Date()): Promise<MaintenanceState> {
  if (forcedOnByEnv()) {
    return {
      on: true,
      until: process.env.MAINTENANCE_UNTIL?.trim() || null,
      reason: cleanMaintenanceReason(process.env.MAINTENANCE_REASON),
      forcedByEnv: true,
      switchOn: false,
      window: null,
      inWindow: false,
    };
  }
  if (!kept || Date.now() - kept.at >= KEEP_MS) {
    try {
      kept = { saved: await readSaved(), at: Date.now() };
    } catch (error) {
      console.error("maintenance: could not read the switch", error);
      if (!kept) return stateOf({ switchOn: false, until: null, reason: null, window: null }, now);
    }
  }
  return stateOf(kept.saved, now);
}

async function save(values: Record<string, string>) {
  await prisma.$transaction(
    Object.entries(values).map(([key, value]) =>
      prisma.portalSetting.upsert({ where: { key }, create: { key, value }, update: { value } })
    )
  );
  forgetMaintenanceState();
}

/** Flips the switch. A reason of undefined leaves the saved one as it is. */
export async function setMaintenance(
  on: boolean,
  until: string | null,
  reason?: string | null
): Promise<void> {
  await save({
    [MAINTENANCE_MODE_KEY]: on ? "on" : "off",
    [MAINTENANCE_UNTIL_KEY]: until ?? "",
    ...(reason === undefined ? {} : { [MAINTENANCE_REASON_KEY]: reason ?? "" }),
  });
}

/** Sets the reason shown on the maintenance page, or clears it with null. */
export async function setMaintenanceReason(reason: string | null): Promise<void> {
  await save({ [MAINTENANCE_REASON_KEY]: reason ?? "" });
}

/** Sets the one-off window, or clears it with null. */
export async function setMaintenanceWindow(
  window: MaintenanceWindow | null,
  { clearReason = false }: { clearReason?: boolean } = {}
): Promise<void> {
  await save({
    [MAINTENANCE_START_KEY]: window ? window.start.toISOString() : "",
    [MAINTENANCE_END_KEY]: window ? window.end.toISOString() : "",
    ...(clearReason ? { [MAINTENANCE_REASON_KEY]: "" } : {}),
  });
}
