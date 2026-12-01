import { toNumber } from "./money";
import { moneyField } from "./moneyField";
import { formatCurrency } from "./format";
import { needsInstallments, normalizePaymentMethod } from "./paymentMethods";
import { isBeforeToday } from "./dateTime";

// Rows of the payment editor: what the attendant typed (valor stays a string
// until it is sent) plus, for voucher rows, the picked voucher's balance so
// the row can be capped without another request.
export const emptyPaymentRow = () => ({ valor: "", forma: "", parcelas: 1, voucher_id: null, voucher: null });

export function initialPaymentRows(restante) {
  const n = toNumber(restante);
  return [{ ...emptyPaymentRow(), valor: n > 0 ? moneyField(n) : "" }];
}

const cents = (v) => Math.round(toNumber(v) * 100);
const isBlank = (row) => cents(row.valor) === 0 && !row.forma;

export const voucherBalance = (voucher) => toNumber(voucher?.balance ?? voucher?.saldo);

export function isVoucherExpired(voucher, now = new Date()) {
  if (!voucher) return false;
  if (String(voucher.status || "").toUpperCase().startsWith("EXPIRAD")) return true;
  const expiry = voucher.expires_at ?? voucher.validade;
  return expiry ? isBeforeToday(expiry, now) : false;
}

// What a voucher picked for rows[index] should cover: the dialog's gap when it
// enforces a total (summary), else the order's balance minus the other rows.
export function voucherRowTarget(rows, index, { summary = null, target = null } = {}) {
  const own = toNumber(rows[index]?.valor);
  if (summary) return summary.falta + own;
  if (target === null || target === undefined) return 0;
  const others = rows.reduce((sum, r, i) => (i === index ? sum : sum + toNumber(r.valor)), 0);
  return Math.max(Math.round((toNumber(target) - others) * 100) / 100, 0);
}

export function applyVoucherToRow(row, voucher, falta) {
  const balance = voucherBalance(voucher);
  // Dialogs without a fixed remaining amount (e.g. "Pagamento") pass falta 0;
  // starting at the voucher's balance beats starting at R$ 0,00.
  const target = toNumber(falta) > 0 ? toNumber(falta) : balance;
  const wanted = cents(row.valor) > 0 ? toNumber(row.valor) : target;
  return {
    ...row,
    forma: "voucher",
    voucher_id: voucher.id,
    voucher: { code: voucher.code, balance },
    valor: moneyField(Math.min(wanted, balance)),
  };
}

export function toApiPayments(rows) {
  return rows
    .filter((row) => !isBlank(row))
    .map((row) => {
      const forma = normalizePaymentMethod(row.forma);
      const out = { amount: cents(row.valor) / 100, forma_pagamento: forma };
      if (needsInstallments(forma)) out.parcelas = Number(row.parcelas) || 1;
      if (forma === "voucher" && row.voucher_id !== null && row.voucher_id !== undefined) {
        out.voucher_id = row.voucher_id;
      }
      return out;
    });
}

// Cents taken from each voucher across all rows. Two rows can pick the same
// voucher; the backend then refuses with 400, so the cap applies to the sum.
export function voucherUsage(rows) {
  const used = new Map();
  for (const row of rows) {
    if (isBlank(row) || normalizePaymentMethod(row.forma) !== "voucher") continue;
    if (row.voucher_id === null || row.voucher_id === undefined) continue;
    used.set(row.voucher_id, (used.get(row.voucher_id) || 0) + cents(row.valor));
  }
  return used;
}

export function isOverVoucherBalance(row, usage) {
  if (!row.voucher || row.voucher_id === null || row.voucher_id === undefined) return false;
  return (usage.get(row.voucher_id) ?? cents(row.valor)) > cents(row.voucher.balance);
}

export function validatePaymentRows(rows, { mustEqual } = {}) {
  const usage = voucherUsage(rows);
  const sharedVoucher = (id) => rows.filter((r) => !isBlank(r) && r.voucher_id === id).length > 1;
  const rowErrors = rows.map((row) => {
    if (isBlank(row)) return {};
    const errors = {};
    const forma = normalizePaymentMethod(row.forma);
    if (!forma) errors.forma = "Escolha a forma de pagamento.";
    if (cents(row.valor) <= 0) errors.valor = "Informe o valor.";
    if (forma === "voucher") {
      if (row.voucher_id === null || row.voucher_id === undefined) {
        errors.voucher = "Escolha o voucher do cliente.";
      } else if (isOverVoucherBalance(row, usage)) {
        const saldo = `O voucher ${row.voucher.code} tem saldo de ${formatCurrency(toNumber(row.voucher.balance))}`;
        errors.valor = sharedVoucher(row.voucher_id)
          ? `${saldo}; as linhas com ele somam ${formatCurrency(usage.get(row.voucher_id) / 100)}.`
          : `${saldo}.`;
      }
    }
    if (forma && needsInstallments(forma)) {
      const n = Number(row.parcelas);
      if (!Number.isInteger(n) || n < 1 || n > 12) errors.parcelas = "Parcelas de 1x a 12x.";
    }
    return errors;
  });

  let totalError = null;
  if (mustEqual !== undefined && mustEqual !== null) {
    const diff = cents(mustEqual) - rows.reduce((sum, row) => sum + cents(row.valor), 0);
    if (diff > 0) totalError = `Falta ${formatCurrency(diff / 100)}.`;
    else if (diff < 0) totalError = `Passou ${formatCurrency(-diff / 100)} do valor.`;
  }

  const valid = !totalError && rowErrors.every((e) => Object.keys(e).length === 0);
  return { valid, rowErrors, totalError };
}

export function paymentSummary(rows, restante) {
  const informadoC = rows.reduce((sum, row) => sum + cents(row.valor), 0);
  const restanteC = cents(restante);
  return {
    restante: restanteC / 100,
    informado: informadoC / 100,
    falta: Math.max(0, restanteC - informadoC) / 100,
    excesso: Math.max(0, informadoC - restanteC) / 100,
  };
}
