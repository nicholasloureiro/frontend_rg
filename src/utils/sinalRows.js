import { emptyPaymentRow } from "./paymentRows";
import { moneyField } from "./moneyField";
import { toNumber } from "./money";
import { needsInstallments, normalizePaymentMethod } from "./paymentMethods";
import { orderToForm } from "./osMappers";

// The wizard's sinal is edited with PaymentRows. Rows loaded from the ledger
// keep the entry's id and data so the save is matched to the same entry
// (backend reconcile_sinal_entries) instead of creating a new one dated today.
// Voucher redemptions and money paid after the sinal (parcial, restante,
// estorno) are not editable here; they still count as paid (otherPaid) so the
// wizard's Restante matches the list and the Financeiro.

const isVoucher = (entry) => Boolean(entry.voucher_id) || normalizePaymentMethod(entry.forma_pagamento) === "voucher";
const signed = (entry) =>
  String(entry.tipo || "").toLowerCase() === "estorno" ? -Math.abs(toNumber(entry.amount)) : toNumber(entry.amount);
const round2 = (n) => Math.round(n * 100) / 100;
// The detail sends "nao_informado" for entries without a method; the select
// shows "Escolha" for it instead of an unknown option.
const editableMethod = (raw) => {
  const key = normalizePaymentMethod(raw);
  return key && key !== "nao informado" ? key : "";
};

export function sinalRowsFromOrder(order) {
  const pagamento = order?.ordem_servico?.pagamento || {};
  const details = (Array.isArray(pagamento.payment_details) ? pagamento.payment_details : []).filter(
    (entry) => entry && typeof entry === "object"
  );

  if (details.length > 0) {
    const cash = details.filter((entry) => String(entry.tipo || "").toLowerCase() === "sinal" && !isVoucher(entry));
    const rows = cash.map((entry) => ({
      ...emptyPaymentRow(),
      valor: moneyField(entry.amount),
      forma: editableMethod(entry.forma_pagamento),
      parcelas: Number(entry.parcelas) || 1,
      ...(entry.id ? { id: entry.id } : {}),
      ...(entry.data ? { data: entry.data } : {}),
    }));
    const paid =
      pagamento.pago_total !== undefined && pagamento.pago_total !== null
        ? toNumber(pagamento.pago_total)
        : details.reduce((sum, entry) => sum + signed(entry), 0);
    const cashSinal = cash.reduce((sum, entry) => sum + toNumber(entry.amount), 0);
    return { rows: rows.length ? rows : [emptyPaymentRow()], otherPaid: round2(paid - cashSinal) };
  }

  // Orders saved before the ledger existed only know the amount paid.
  const rows = (orderToForm(order || {}).sinalForms || []).map((form) => ({
    ...emptyPaymentRow(),
    valor: toNumber(form.amount) > 0 ? moneyField(form.amount) : "",
    forma: editableMethod(form.forma_pagamento),
  }));
  return { rows: rows.length ? rows : [emptyPaymentRow()], otherPaid: 0 };
}

// Shape the payload builder, the validation and the preview already read.
export function sinalRowsToForms(rows) {
  return (rows || []).map((row) => {
    const cents = Math.round(toNumber(row.valor) * 100);
    const forma = normalizePaymentMethod(row.forma) || "";
    const out = { amount: cents > 0 ? (cents / 100).toFixed(2) : "", forma_pagamento: forma };
    if (needsInstallments(forma)) out.parcelas = Number(row.parcelas) || 1;
    if (row.id) out.id = row.id;
    if (row.data) out.data = row.data;
    return out;
  });
}
