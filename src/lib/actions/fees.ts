"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireFeesAccess } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/activity.server";
import { dayKey } from "@/lib/check-in";
import { isPaymentMethod, parseRinggit, rm } from "@/lib/fees";
import { BANDS, parsePercent, percent } from "@/lib/fee-plans";
import type { ReceiptData } from "@/lib/receipt";
import {
  type ReceiptInput,
  type Result,
  type StudentInput,
  createReceipt,
  addFeeSubject,
  deleteFeeSubject,
  deletePrice,
  addExtraCharge,
  deleteExtraCharge,
  saveExtraCharge,
  saveTaxRateBp,
  savePrice,
  priceReceipt,
  sendReceipt,
  voidReceipt,
} from "@/lib/fees.server";

function refresh() {
  revalidatePath("/payment", "layout");
}

const text = (v: FormDataEntryValue | null) => (typeof v === "string" ? v : "");

const bandLabel = (band: string) => BANDS.find((b) => b.key === band)?.label ?? band;
const subjectCount = (n: number) => `${n} subject${n === 1 ? "" : "s"}`;

// ---- prices -----------------------------------------------------------------

/** "" -> null; otherwise an amount in sen, or NaN when it is not one. */
function amountOf(v: FormDataEntryValue | null): number | null {
  const raw = text(v).trim();
  if (raw === "") return null;
  return parseRinggit(raw) ?? Number.NaN;
}

export async function savePriceRow(band: string, _prev: Result, formData: FormData): Promise<Result> {
  const session = await requireFeesAccess();
  const monthlySen = amountOf(formData.get("monthly"));
  const promoSen = amountOf(formData.get("promoPrice"));
  if (Number.isNaN(monthlySen) || Number.isNaN(promoSen)) return { error: "Enter amounts such as 80 or 80.50." };
  const months = text(formData.get("promoMonths")).trim();
  const subjects = Number(formData.get("subjects"));
  const r = await savePrice({
    band,
    subjects,
    monthlySen,
    promoMonths: months === "" ? null : Number(months),
    promoSen,
  });
  if (!r.error) {
    await logActivity(
      session,
      "fees.update",
      `Set the price for ${bandLabel(band)}, ${subjectCount(subjects)}${monthlySen === null ? "" : ` (${rm(monthlySen)} a month)`}`
    );
  }
  refresh();
  return r;
}

export async function saveExtra(id: string, _prev: Result, formData: FormData): Promise<Result> {
  const session = await requireFeesAccess();
  const amount = amountOf(formData.get("amount"));
  if (Number.isNaN(amount)) return { error: "Enter an amount such as 30." };
  const r = await saveExtraCharge(id, text(formData.get("label")), amount);
  if (!r.error) {
    const label = text(formData.get("label")).trim();
    await logActivity(session, "fees.update", `Updated extra charge "${label}"${amount === null ? "" : ` (${rm(amount)})`}`, id);
  }
  refresh();
  return r;
}

export async function addExtra(_prev: Result, formData: FormData): Promise<Result> {
  const session = await requireFeesAccess();
  const amount = amountOf(formData.get("amount"));
  if (Number.isNaN(amount)) return { error: "Enter an amount such as 30." };
  const r = await addExtraCharge(text(formData.get("label")), amount);
  if (!r.error) {
    const label = text(formData.get("label")).trim();
    await logActivity(session, "fees.create", `Added extra charge "${label}"${amount === null ? "" : ` (${rm(amount)})`}`);
  }
  refresh();
  return r;
}

export async function removeExtra(id: string): Promise<Result> {
  const session = await requireFeesAccess();
  const extra = await prisma.feeExtra.findUnique({ where: { key: id }, select: { label: true } });
  const r = await deleteExtraCharge(id);
  if (!r.error) await logActivity(session, "fees.delete", `Removed extra charge "${extra?.label ?? id}"`, id);
  refresh();
  return r;
}

export async function saveTaxRate(_prev: Result, formData: FormData): Promise<Result> {
  const session = await requireFeesAccess();
  const bp = parsePercent(text(formData.get("rate")));
  const r = await saveTaxRateBp(bp);
  if (!r.error && bp !== null) await logActivity(session, "fees.update", `Set the tax rate to ${percent(bp)}`);
  refresh();
  return r;
}

export async function removePriceRow(band: string, subjects: number): Promise<Result> {
  const session = await requireFeesAccess();
  const r = await deletePrice(band, subjects);
  if (!r.error) await logActivity(session, "fees.delete", `Removed the price for ${bandLabel(band)}, ${subjectCount(subjects)}`);
  refresh();
  return r;
}

// ---- subjects ---------------------------------------------------------------

export async function addSubject(_prev: Result, formData: FormData): Promise<Result> {
  const session = await requireFeesAccess();
  const r = await addFeeSubject(text(formData.get("name")));
  if (!r.error) {
    const name = text(formData.get("name")).trim().replace(/\s+/g, " ");
    await logActivity(session, "fees.create", `Added fee subject "${name}"`);
  }
  refresh();
  return r;
}

export async function removeSubject(id: string): Promise<Result> {
  const session = await requireFeesAccess();
  const subject = await prisma.feeSubject.findUnique({ where: { id }, select: { name: true } });
  const r = await deleteFeeSubject(id);
  if (!r.error) await logActivity(session, "fees.delete", `Removed fee subject "${subject?.name ?? id}"`, id);
  refresh();
  return r;
}

// ---- receipts ---------------------------------------------------------------

/** The children, sent by the form as JSON; shapes are checked when priced. */
function studentsOf(formData: FormData): StudentInput[] {
  try {
    const v = JSON.parse(text(formData.get("students")));
    return Array.isArray(v) ? v.slice(0, 50) : [];
  } catch {
    return [];
  }
}

function receiptInput(formData: FormData): ReceiptInput | { error: string } {
  const method = formData.get("method");
  if (!isPaymentMethod(method)) return { error: "Choose how it was paid." };
  const paidOn = text(formData.get("paidOn"));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(paidOn)) return { error: "Enter the date it was paid." };
  if (paidOn > dayKey()) return { error: "The payment date cannot be in the future." };
  return {
    name: text(formData.get("name")),
    email: text(formData.get("email")),
    students: studentsOf(formData),
    method,
    paidOn,
    note: text(formData.get("note")).trim().slice(0, 300) || null,
    taxRateBp: parsePercent(text(formData.get("taxRate")) || "0") ?? -1,
    extraDiscountSen: parseRinggit(text(formData.get("discount")) || "0") ?? -1,
    discountNote: text(formData.get("discountNote")).trim().slice(0, 100) || null,
  };
}

/** The receipt as it will be sent, priced on the server, for the admin to check. */
export async function previewReceipt(formData: FormData): Promise<{ error: string } | { data: ReceiptData }> {
  await requireFeesAccess();
  const input = receiptInput(formData);
  if ("error" in input) return input;
  return priceReceipt(input);
}

export async function sendNewReceipt(formData: FormData): Promise<{ error: string }> {
  const session = await requireFeesAccess();
  const input = receiptInput(formData);
  if ("error" in input) return input;
  const r = await createReceipt(input, session.user.id);
  if ("error" in r) return r;
  const receipt = await prisma.feeReceipt.findUnique({
    where: { id: r.receiptId },
    select: { receiptNo: true, name: true, amountSen: true },
  });
  if (receipt) {
    await logActivity(
      session,
      "fees.create",
      `Issued receipt #${receipt.receiptNo} to ${receipt.name} (${rm(receipt.amountSen)})${r.sent ? "" : ", email not sent"}`,
      r.receiptId
    );
  }
  refresh();
  redirect(`/payment/receipts/${r.receiptId}?${r.sent ? "sent" : "unsent"}=1`);
}

export async function resendReceipt(id: string): Promise<Result> {
  const session = await requireFeesAccess();
  const r = await sendReceipt(id);
  if (!r.error) {
    const receipt = await prisma.feeReceipt.findUnique({ where: { id }, select: { receiptNo: true, name: true } });
    await logActivity(session, "fees.resend", `Resent receipt #${receipt?.receiptNo ?? id} to ${receipt?.name ?? "the payer"}`, id);
  }
  refresh();
  return r;
}

export async function cancelReceipt(id: string, reason: string): Promise<Result> {
  const session = await requireFeesAccess();
  const r = await voidReceipt(id, reason, session.user.id);
  if (!r.error) {
    const receipt = await prisma.feeReceipt.findUnique({
      where: { id },
      select: { receiptNo: true, name: true, amountSen: true },
    });
    await logActivity(
      session,
      "fees.void",
      `Voided receipt #${receipt?.receiptNo ?? id}${receipt ? ` for ${receipt.name} (${rm(receipt.amountSen)})` : ""}: ${reason.trim()}`,
      id
    );
  }
  refresh();
  return r;
}
