import { formatCurrency } from "./format";
import { toNumber } from "./money";
import { phaseLabel } from "./orderPhase";

// Undoing a cancellation is a phase change out of CANCELADA (admin
// change-phase/): the server restores total_value from total_value_original,
// clears the fine and voids the unused cancellation voucher. The phase the
// order had before the cancel is not stored, so the admin picks it.
// RECUSADA is left out: the server refuses it for an order with money paid,
// which is every cancelled one.
export const UNDO_TARGETS = ["PENDENTE", "EM_PRODUCAO", "AGUARDANDO_RETIRADA", "AGUARDANDO_DEVOLUCAO", "FINALIZADO"].map(
  (value) => ({ value, label: phaseLabel(value) })
);

const money = (value) => formatCurrency(toNumber(value)).replace(/\u00a0/g, " ");

const generated = (order) => (order?.vouchers || []).filter((v) => v && v.relacao === "GERADO");

// The voucher a client already spent cannot be voided; the server answers 400
// and the admin has to undo those payments first.
export function usedCancellationVoucher(order) {
  const used = generated(order).find((v) => toNumber(v.used) > 0 || (v.usages || []).length > 0);
  if (!used) return null;
  return { code: used.code, orders: [...new Set((used.usages || []).map((u) => u.order_id))] };
}

// What the confirmation tells the admin before the click, in plain words.
export function undoConsequences(order) {
  const lines = [];
  generated(order)
    .filter((v) => v.status !== "CANCELADO")
    .forEach((v) => {
      lines.push(`O voucher ${v.code} (${money(v.amount)}) gerado no cancelamento será anulado.`);
    });
  const original = order?.total_value_original;
  const fine = toNumber(order?.multa_cancelamento);
  if (original !== null && original !== undefined) {
    lines.push(
      fine > 0
        ? `O valor total volta para ${money(original)} e a multa de ${money(fine)} deixa de existir.`
        : `O valor total volta para ${money(original)}.`
    );
  }
  const estorno = (order?.ordem_servico?.pagamento?.payment_details || [])
    .filter((p) => p?.tipo === "estorno")
    .reduce((sum, p) => sum + Math.abs(toNumber(p.amount)), 0);
  if (estorno > 0) {
    lines.push(
      `O estorno de ${money(estorno)} continua no histórico de pagamentos; acerte-o à parte se for o caso.`
    );
  }
  return lines;
}
