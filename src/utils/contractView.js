import { ITEM_LABELS, isSuitType, joinFilled } from "./osItems";
import { paymentMethodLabel } from "./paymentMethods";
import { toNumber } from "./money";
import { formatDateBR } from "./dateTime";

export const isAdminUser = (user) => user?.person?.person_type?.type === "ADMINISTRADOR";

const CLOSED_FOR_STAFF = ["FINALIZADO", "RECUSADA", "CANCELADA"];

// The OS detail does not send the phase today; list rows do. The closing
// dates are only set when the order reaches those phases, so they identify
// the read-only cases when the phase is missing.
export function orderPhase(order) {
  if (!order) return null;
  if (order.phase) return order.phase;
  if (order.data_cancelamento) return "CANCELADA";
  if (order.data_recusa) return "RECUSADA";
  if (order.data_finalizado) return "FINALIZADO";
  return null;
}

// Admins correct data on any OS (the backend saves without changing the
// phase); staff keep today's limits on closed orders.
export function canEdit(order, user) {
  if (isAdminUser(user)) return true;
  return !CLOSED_FOR_STAFF.includes(orderPhase(order));
}

// "Editar cliente / itens / pagamento" on the contract view opens the wizard
// straight on the step that holds the data (/ordens/:id?etapa=…&voltar=contrato).
const STEP_BY_ETAPA = { cliente: 0, itens: 1, pagamento: 5 };

export function wizardJump(search) {
  const params = new URLSearchParams(String(search ?? ""));
  return {
    step: STEP_BY_ETAPA[params.get("etapa")] ?? 0,
    backToContract: params.get("voltar") === "contrato",
  };
}

// Saving a correction made from the contract must not move the OS: a strict
// save of a PENDENTE order with items sends it to production (that is what
// "Finalizar OS" is for), and a strict save of a sale still in production
// sends it to AGUARDANDO_RETIRADA, so those are saved as drafts. Later phases
// and closed orders keep their phase on a strict save.
// Without the list's phase (a reload, a link, the client history) only the
// closing dates are trustworthy: a production date survives a refusal from
// EM_PRODUCAO and "Voltar para pendentes", so a PENDENTE order can carry one.
export function correctionSavesAsDraft(order, listPhase, { sale = false } = {}) {
  const phase = listPhase || orderPhase(order);
  if (!phase) return true;
  return phase === "PENDENTE" || (sale && phase === "EM_PRODUCAO");
}

export function isContractOutdated(orderContract, currentContract) {
  const mine = Number(orderContract?.version);
  const latest = Number(currentContract?.version);
  return Number.isFinite(mine) && Number.isFinite(latest) && mine > 0 && mine < latest;
}

const field = (label, value) => (value === null || value === undefined || String(value).trim() === "" ? null : `${label} ${value}`);

function itemText(item) {
  const parts = [field("Nº", item.numero), field("Cor", item.cor)];
  if (item.tipo === "paleto" || item.tipo === "camisa") parts.push(field("Manga", item.manga));
  if (item.tipo === "calca") parts.push(field("Cós", item.cintura), field("Comprimento", item.perna));
  parts.push(item.extras, item.descricao);
  if (item.extensor) parts.push("com extensor");
  if (item.venda) parts.push("venda");
  return joinFilled(parts, " · ");
}

// "Paletó 1", "Paletó 2"… so the contract and the counter talk about the same
// piece; accessories are one per type and keep their plain name.
export function contractItemLines(order) {
  const os = order?.ordem_servico || {};
  const all = [...(os.itens || []), ...(os.acessorios || [])];
  const seen = {};
  return all.map((item) => {
    const n = seen[item.tipo] || 0;
    seen[item.tipo] = n + 1;
    const base = ITEM_LABELS[item.tipo] || item.tipo;
    return {
      key: `${item.tipo}-${n}`,
      label: isSuitType(item.tipo) ? `${base} ${n + 1}` : base,
      text: itemText(item),
    };
  });
}

const TIPO_LABELS = { sinal: "Sinal", parcial: "Parcial", restante: "Restante", estorno: "Estorno", retirada: "Retirada" };

export function contractPaymentLines(order) {
  const details = order?.ordem_servico?.pagamento?.payment_details || [];
  return details.map((p, index) => ({
    key: p.id ?? `p-${index}`,
    tipo: TIPO_LABELS[p.tipo] || (p.tipo ? p.tipo.charAt(0).toUpperCase() + p.tipo.slice(1) : "Pagamento"),
    forma: paymentMethodLabel(p.forma_pagamento, p.parcelas),
    amount: toNumber(p.amount),
    date: formatDateBR(p.data),
  }));
}
