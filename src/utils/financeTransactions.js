import { toNumber } from "./money";
import { mergeTotalsByMethod, normalizePaymentMethod, paymentMethodFilterOptions, paymentMethodLabel } from "./paymentMethods";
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
// `legacyLedger` = the production backend before the ledger release: it drops
// parcelas silently and its `time` is cut from UTC text, so neither is editable;
// a new day is written over the stored text (`rawData`) to keep its time.
export function buildPaymentEntryPatch(tx, form, { legacyLedger = false, rawData } = {}) {
  const patch = {};
  if (cents(form.amount) !== cents(Math.abs(toNumber(tx.amount)))) {
    patch.amount = cents(form.amount) / 100;
  }

  const beforeMethod = normalizePaymentMethod(tx.payment_method);
  const afterMethod = normalizePaymentMethod(form.forma);
  if (afterMethod && afterMethod !== beforeMethod) patch.forma_pagamento = afterMethod;

  if (!legacyLedger && afterMethod === "credito") {
    const before = Number(tx.parcelas) || 1;
    const after = Number(form.parcelas) || 1;
    if (after !== before || (patch.forma_pagamento && after > 1)) patch.parcelas = after;
  }

  const original = entryDateParts(tx);
  const date = form.date || original.date;
  if (legacyLedger) {
    if (date !== original.date) patch.data = shiftEntryDay(rawData, date);
    return patch;
  }
  const time = form.time || "";
  if (date !== original.date || time !== original.time) {
    patch.data = time ? `${date}T${time}:00` : date;
  }
  return patch;
}

// Same stored instant text on another day: "2026-11-30T23:10:17+00:00" moved to
// the 29th keeps "T23:10:17+00:00", so neither the time nor its offset is lost.
export function shiftEntryDay(raw, newDate) {
  const text = typeof raw === "string" ? raw : "";
  if (!/^\d{4}-\d{2}-\d{2}/.test(text)) return newDate;
  return `${newDate}${text.slice(10)}`;
}

// The ledger release adds applied_filters, total_voucher (with a total_amount
// that already excludes vouchers), parcelas and a São Paulo `time`. Without it
// (`ledgerV2` false) vouchers are taken out of the cash total here, so the hero
// matches the cards and the "não entra no caixa" box.
export function normalizeFinanceSummary(payload) {
  const transactions = Array.isArray(payload?.transactions)
    ? payload.transactions.map((tx) => ({ ...tx, amount: toNumber(tx.amount) }))
    : [];
  const ledgerV2 = Boolean(payload && typeof payload === "object" && "applied_filters" in payload);
  const hasVoucherTotal = payload?.total_voucher !== undefined && payload?.total_voucher !== null;
  const legacyVoucher = mergeTotalsByMethod(payload?.totals_by_method).voucher || 0;
  const totalVoucher = hasVoucherTotal ? toNumber(payload.total_voucher) : legacyVoucher;
  const rawTotal = toNumber(payload?.total_amount);
  return {
    ledgerV2,
    total_transactions: payload?.total_transactions ?? transactions.length,
    total_amount: hasVoucherTotal ? rawTotal : Math.round((rawTotal - legacyVoucher) * 100) / 100,
    totals_by_method: payload?.totals_by_method || {},
    total_voucher: totalVoucher,
    applied_method: payload?.applied_filters?.payment_method ?? undefined,
    transactions,
  };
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

// `?forma=` comes from a URL anyone can edit; an unknown value would send a
// filter the API ignores while the screen claims "Filtrado por …".
export function methodFromParam(raw) {
  const key = normalizePaymentMethod(raw);
  if (!key) return "";
  return paymentMethodFilterOptions().some((o) => o.value === key) ? key : "";
}

// The API's total_amount leaves vouchers out but total_transactions counts their
// rows, so "total ÷ count" mixed two different sets. The average uses every row on
// both sides (cash + voucher over all rows); the hero total stays cash-only,
// except under the voucher filter, where the cash total is zero by definition.
export function heroFigures(summary, methodFilter) {
  const cash = toNumber(summary?.total_amount);
  const voucher = toNumber(summary?.total_voucher);
  const count = Number(summary?.total_transactions) || 0;
  const onlyVoucher = methodFilter === "voucher";
  const amount = onlyVoucher ? voucher : cash;
  const moved = cash + voucher;
  return {
    amount,
    count,
    average: count > 0 ? Math.round((moved / count) * 100) / 100 : 0,
    averageIncludesVoucher: !onlyVoucher && voucher > 0 && count > 0,
  };
}
