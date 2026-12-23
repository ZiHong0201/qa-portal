"use server";

import { revalidatePath } from "next/cache";
import { requireSuperAdmin } from "@/lib/permissions";
import { logActivity } from "@/lib/activity.server";
import {
  getMaintenanceState,
  setMaintenance,
  setMaintenanceReason,
  setMaintenanceWindow,
} from "@/lib/maintenance.server";
import { cleanMaintenanceReason, parseMalaysianLocal, toMalaysianLocal } from "@/lib/maintenance";
import type { FormState } from "@/lib/actions/auth";

const MAX_UNTIL = 60;

// Maintenance closes every centre at once, so only the super admin may switch it.
export async function switchMaintenance(on: boolean, formData: FormData) {
  const session = await requireSuperAdmin();
  const raw = String(formData.get("until") ?? "").trim().slice(0, MAX_UNTIL);
  // The expected-back time belongs to one stretch of maintenance: cleared when it ends.
  const until = on && raw ? raw : null;
  // So does the reason: saved as typed when turning on, and cleared when
  // turning off - unless a scheduled window is still open or to come, which
  // the same reason then explains.
  const reason = on
    ? cleanMaintenanceReason(String(formData.get("reason") ?? ""))
    : (await getMaintenanceState()).window
      ? undefined
      : null;
  await setMaintenance(on, until, reason);
  await logActivity(
    session,
    "maintenance.switch",
    on
      ? `Turned maintenance mode on${until ? ` (back ${until})` : ""}${reason ? `: ${reason}` : ""}`
      : "Turned maintenance mode off"
  );
  revalidatePath("/admin/master-data");
}

/** Saves, changes or (left empty) clears the reason, without touching the switch. */
export async function saveMaintenanceReason(formData: FormData) {
  const session = await requireSuperAdmin();
  const reason = cleanMaintenanceReason(String(formData.get("reason") ?? ""));
  await setMaintenanceReason(reason);
  await logActivity(
    session,
    "maintenance.reason",
    reason ? `Set the maintenance reason: ${reason}` : "Cleared the maintenance reason"
  );
  revalidatePath("/admin/master-data");
}

/** Sets the one-off window, start and end in Malaysian time. */
export async function scheduleMaintenance(_prev: FormState, formData: FormData): Promise<FormState> {
  const session = await requireSuperAdmin();
  const start = parseMalaysianLocal(String(formData.get("start") ?? ""));
  const end = parseMalaysianLocal(String(formData.get("end") ?? ""));
  if (!start || !end) return { error: "Pick both a start and an end." };
  if (end <= start) return { error: "The end must be after the start." };
  if (end <= new Date()) return { error: "That window has already ended." };
  await setMaintenanceWindow({ start, end });
  await logActivity(
    session,
    "maintenance.schedule",
    `Scheduled maintenance from ${toMalaysianLocal(start).replace("T", " ")} to ${toMalaysianLocal(end).replace("T", " ")}`
  );
  revalidatePath("/admin/master-data");
  return {};
}

/** Removes the window, ending it now if it is open. */
export async function cancelMaintenanceWindow() {
  const session = await requireSuperAdmin();
  // The reason goes with the window, unless the switch is on and still needs it.
  await setMaintenanceWindow(null, { clearReason: !(await getMaintenanceState()).switchOn });
  await logActivity(session, "maintenance.schedule", "Cancelled the scheduled maintenance");
  revalidatePath("/admin/master-data");
}
