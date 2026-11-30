import { toNumber } from "./money";
import { mergeTotalsByMethod, normalizePaymentMethod, paymentMethodLabel } from "./paymentMethods";
import { todaySaoPaulo } from "./dateTime";

const cents = (value) => Math.round(toNumber(value) * 100);

// The finance API sends date "YYYY-MM-DD" and time "HH:MM" (null = no time).
// Older payloads put a full ISO instant in `date`.
export function entryDateParts(tx) {
  const raw = String(tx?.date ?? "");
  let date = "";
  if (/T\d{2}:\d{2}.*(Z|[+-]\d{2}:?\d{2})$/.test(raw)) {
    const instant = new Date(raw);
    if (!Number.isNaN(instant.getTime())) date = todaySaoPaulo(instant);
  }
  if (!date) date = /^(\d{4}-\d{2}-\d{2})/.exec(raw)?.[1] || "";
  const timeMatch = /^(\d{1,2}):(\d{2})/.exec(String(tx?.time ?? ""));
  const time = timeMatch ? `${timeMatch[1].padStart(2, "0")}:${timeMatch[2]}` : "";
  return { date, time };
}

// PATCH only what the admin changed: a PATCH without `data` keeps the stored
// datetime, while the old dialog always sent a date-only value and wiped the time.
export function buildPaymentEntryPatch(tx, form) {
  const patch = {};
  if (cents(form.amount) !== cents(Math.abs(toNumber(tx.amount)))) {
    patch.amount = cents(form.amount) / 100;
  }

  const beforeMethod = normalizePaymentMethod(tx.payment_method);
  const afterMethod = normalizePaymentMethod(form.forma);
  if (afterMethod && afterMethod !== beforeMethod) patch.forma_pagamento = afterMethod;

  if (afterMethod === "credito") {
    const before = Number(tx.parcelas) || 1;
    const after = Number(form.parcelas) || 1;
    if (after !== before || (patch.forma_pagamento && after > 1)) patch.parcelas = after;
  }

  const original = entryDateParts(tx);
  const date = form.date || original.date;
  const time = form.time || "";
  if (date !== original.date || time !== original.time) {
    patch.data = time ? `${date}T${time}:00` : date;
  }
  return patch;
}

export function transactionKey(tx, index) {
  if (tx?.entry_id) return `e:${tx.entry_id}`;
  // Legacy rows can share order, date and type; the index keeps keys unique.
  return ["l", tx?.order_id ?? "-", tx?.transaction_type ?? "-", tx?.date ?? "-", tx?.time ?? "-", tx?.amount ?? "-", index].join(":");
}

// Voucher redemptions are not cash, so they stay out of the cards and of the
// percentage denominator (the API's total_amount excludes them too).
export function methodCards(totalsByMethod) {
  const merged = mergeTotalsByMethod(totalsByMethod);
  const entries = Object.entries(merged).filter(([key]) => key !== "voucher");
  const sum = entries.reduce((acc, [, amount]) => acc + amount, 0);
  return entries
    .sort(([, a], [, b]) => b - a)
    .map(([key, amount]) => ({
      key,
      label: paymentMethodLabel(key),
      amount,
      percent: sum > 0 ? Math.round((amount / sum) * 1000) / 10 : 0,
    }));
}
