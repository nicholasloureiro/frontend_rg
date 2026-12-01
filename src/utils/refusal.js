import { toNumber } from "./money";

const firstDefined = (...values) => values.find((v) => v !== null && v !== undefined && v !== "");

// Net paid (payments minus estornos). The detail sends pagamento.pago_total,
// which already nets estornos; list rows only carry advance_payment.
export function netPaid(order) {
  if (!order) return 0;
  return toNumber(
    firstDefined(
      order.ordem_servico?.pagamento?.pago_total,
      order.pagamento?.pago_total,
      order.valor_pago,
      order.advance_payment
    )
  );
}

// refuse/ only takes PENDENTE, EM_PRODUCAO and AGUARDANDO_RETIRADA; with the
// clothes already out (ATRASADO is a late AGUARDANDO_DEVOLUCAO) only cancel/
// applies, paid or not.
const CANCEL_ONLY_PHASES = ["AGUARDANDO_DEVOLUCAO", "ATRASADO"];

// The backend refuses "refuse/" with 400 when money was paid: that order is a
// sale being undone, so the UI opens the cancel dialog (voucher) instead.
export function decideRefuseOrCancel(order, phase) {
  if (CANCEL_ONLY_PHASES.includes(order?.phase || phase)) return "cancelar";
  return Math.round(netPaid(order) * 100) > 0 ? "cancelar" : "recusar";
}
