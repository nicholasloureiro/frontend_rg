import { daysSince } from "./dateTime";
import { toNumber } from "./money";
import { decideRefuseOrCancel } from "./refusal";

// Which actions each phase of /ordens offers used to be written twice (cards
// and table) and drifted apart: the table offered Cancelar/Editar even on
// finalized orders. Both views now read this table.

export const TABS = [
  { key: "PENDENTE", label: "PENDENTES", color: "#0095e2", empty: "Nenhuma OS pendente." },
  { key: "EM_PRODUCAO", label: "EM PRODUÇÃO", color: "#4067a2", empty: "Nenhuma OS em produção." },
  {
    key: "AGUARDANDO_RETIRADA",
    label: "AGUARDANDO RETIRADA",
    color: "#e2d502",
    empty: "Nenhuma OS aguardando retirada.",
  },
  {
    key: "AGUARDANDO_DEVOLUCAO",
    label: "AGUARDANDO DEVOLUÇÃO",
    color: "#1c3b4d",
    empty: "Nenhuma OS aguardando devolução.",
  },
  { key: "ATRASADO", label: "ATRASADAS", color: "#f44336", empty: "Nenhuma OS atrasada." },
  { key: "RECUSADA", label: "RECUSADAS", color: "#9e9e9e", empty: "Nenhuma OS recusada." },
  { key: "CANCELADA", label: "CANCELADAS", color: "#6d4c41", empty: "Nenhuma OS cancelada." },
  { key: "FINALIZADO", label: "FINALIZADAS", color: "#4caf50", empty: "Nenhuma OS finalizada." },
];

export const tabByKey = (key) => TABS.find((tab) => tab.key === key);

// "ATRASADAS" → "Atrasadas", for sentences ("Mostrando a OS #12 em Atrasadas").
export function tabName(key) {
  const label = tabByKey(key)?.label;
  if (!label) return "";
  const lower = label.toLocaleLowerCase("pt-BR");
  return lower.charAt(0).toLocaleUpperCase("pt-BR") + lower.slice(1);
}

// One vocabulary for a single phase (chips, search results, contract view,
// client history). Feminine because it describes "a OS". VIRTUAL rows are the
// ledger's stand-alone payments, not real orders.
const PHASE_LABELS = {
  PENDENTE: "Pendente",
  EM_PRODUCAO: "Em produção",
  AGUARDANDO_RETIRADA: "Aguardando retirada",
  AGUARDANDO_DEVOLUCAO: "Aguardando devolução",
  ATRASADO: "Atrasada",
  RECUSADA: "Recusada",
  FINALIZADO: "Finalizada",
  CANCELADA: "Cancelada",
  VIRTUAL: "Lançamento avulso",
};

// Older rows and some endpoints send "Aguardando retirada" or accented names
// instead of the enum.
const phaseKey = (phase) =>
  String(phase ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, "_");

export function phaseLabel(phase) {
  const key = phaseKey(phase);
  if (!key) return "Sem fase";
  if (PHASE_LABELS[key]) return PHASE_LABELS[key];
  const words = key.toLowerCase().replace(/_/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function phaseClassName(phase) {
  const key = phaseKey(phase);
  const slug = PHASE_LABELS[key] ? key.toLowerCase().replace(/_/g, "-") : "desconhecida";
  return `phase-chip phase-${slug}`;
}

const CLOSED_PHASES = ["FINALIZADO", "RECUSADA", "CANCELADA"];

// Same phases the API refuses to non-admins (403 on strict and draft update).
// An order sent there by "Alterar fase" may have no closing date, so the phase
// (from the row, or the list tab the OS was opened from) counts as well.
export const isReadOnly = (order, listPhase) =>
  !!(order?.data_finalizado || order?.data_recusa || order?.data_cancelamento) ||
  CLOSED_PHASES.includes(phaseKey(order?.phase)) ||
  CLOSED_PHASES.includes(phaseKey(listPhase));

// The store gives one day of grace: a rental due yesterday is often returned
// first thing today, and flagging it red sent attendants chasing clients who
// were on their way. Same constant as the backend (late only when the due date
// is before today − 1 day), so the tab counts and the badges agree.
export const LATE_TOLERANCE_DAYS = 1;

const isOverdue = (value, now) => {
  const days = daysSince(value, now);
  return days !== null && days > LATE_TOLERANCE_DAYS;
};

// Same rule as the backend's late-return flag: the return date decides; only
// an order without one falls back to the event having passed.
const isLateReturn = (order, now) => {
  if (order.data_devolvido) return false;
  return order.devolucao_date ? isOverdue(order.devolucao_date, now) : isOverdue(order.event_date, now);
};

// `esta_atrasada` is only kept in sync while the order waits for pickup and
// stays true after it moves on, so a late pickup used to flag an order as late
// for the whole return phase. Each phase now judges its own date.
export function isLateInPhase(order, tab, now = new Date()) {
  if (!order) return false;
  // Atrasadas holds the late returns; it judges the same date, so its cards
  // show the badge and the red return date too.
  if (tab === "AGUARDANDO_DEVOLUCAO" || tab === "ATRASADO") return isLateReturn(order, now);
  if (tab === "AGUARDANDO_RETIRADA") {
    if (order.data_retirado) return false;
    // Same rule as the backend's late-pickup flag: past pickup date, or the
    // event already happened without the clothes leaving the store.
    return isOverdue(order.retirada_date, now) || isOverdue(order.event_date, now);
  }
  return false;
}

const A = {
  editar: { id: "editar", label: "Editar" },
  atendente: { id: "atendente", label: "Atendente" },
  // After the rental the attendant is who gets the sale's credit, so changing
  // it is an admin correction (the API answers 403 to anyone else).
  atendenteAdmin: { id: "atendente", label: "Atendente", adminOnly: true, menu: true },
  produzida: { id: "produzida", label: "Marcar produzida" },
  retirada: { id: "retirada", label: "Retirada" },
  devolvida: { id: "devolvida", label: "Devolução" },
  pagamento: { id: "pagamento", label: "Pagamento" },
  imprimir: { id: "imprimir", label: "Imprimir" },
  contrato: { id: "contrato", label: "Contrato" },
  reabrir: { id: "reabrir", label: "Voltar para pendentes" },
  estorno: { id: "estorno", label: "Estorno", adminOnly: true, menu: true },
  fase: { id: "fase", label: "Alterar fase", adminOnly: true, menu: true },
  desfazer: { id: "desfazer", label: "Desfazer cancelamento", adminOnly: true, menu: true },
  cancelar: { id: "cancelar", label: "Cancelar", tone: "danger" },
  // After pickup the clothes are out of the store: a clause-3 credit for a used
  // rental is the admin's call (the API refuses it to everyone else).
  cancelarAposRetirada: { id: "cancelar", label: "Cancelar", tone: "danger", adminOnly: true },
  excluir: { id: "excluir", label: "Excluir", tone: "danger", adminOnly: true, menu: true },
};

// Order matters: the first entry is the phase's main action, destructive
// ones come last so a slip of the finger never lands on them first.
const BY_PHASE = {
  PENDENTE: ["editar", "atendente", "imprimir", "contrato", "cancelar", "excluir"],
  EM_PRODUCAO: ["produzida", "editar", "pagamento", "imprimir", "contrato", "fase", "atendenteAdmin", "cancelar", "excluir"],
  AGUARDANDO_RETIRADA: ["retirada", "editar", "pagamento", "imprimir", "contrato", "fase", "atendenteAdmin", "cancelar", "excluir"],
  AGUARDANDO_DEVOLUCAO: ["devolvida", "pagamento", "imprimir", "contrato", "estorno", "fase", "atendenteAdmin", "cancelarAposRetirada", "excluir"],
  // A late return lives only here now, so it needs the same money actions as
  // AGUARDANDO_DEVOLUCAO: the client usually pays the balance when bringing it back.
  ATRASADO: ["devolvida", "editar", "pagamento", "imprimir", "contrato", "estorno", "fase", "atendenteAdmin", "cancelarAposRetirada", "excluir"],
  RECUSADA: ["reabrir", "imprimir", "contrato", "atendenteAdmin", "cancelar", "excluir"],
  // Leaving CANCELADA is the undo (change-phase restores totals and voids the
  // voucher), so it gets its own name instead of a generic "Alterar fase".
  CANCELADA: ["imprimir", "contrato", "desfazer", "atendenteAdmin", "excluir"],
  FINALIZADO: ["imprimir", "contrato", "estorno", "fase", "atendenteAdmin", "excluir"],
};

// One button, two outcomes: an unpaid OS is a refusal (the client did not
// close), a paid one is a sale being undone under clause 3. The label says
// which, so the attendant knows before clicking.
const CANCEL_LABELS = { recusar: "Recusar atendimento", cancelar: "Cancelar OS" };

const owesNothing = (order) =>
  order?.remaining_payment !== undefined &&
  order?.remaining_payment !== null &&
  toNumber(order.remaining_payment) <= 0;

export function actionsFor(phase, { isAdmin = false, order } = {}) {
  const keys = BY_PHASE[phase] || ["imprimir", "contrato"];
  const cancelKind = decideRefuseOrCancel(order, phase);
  return keys
    .map((key) => ({ tone: "default", menu: false, adminOnly: false, ...A[key] }))
    .filter((action) => isAdmin || !action.adminOnly)
    // Same "picked up" test as the API: a pickup date counts in any phase.
    .filter((action) => isAdmin || !(action.id === "cancelar" && order?.data_retirado))
    .filter((action) => !(action.id === "pagamento" && owesNothing(order)))
    // A refused OS is already refused; only legacy ones with money paid can
    // still be cancelled (the backend accepts cancel/ for them).
    .filter((action) => !(action.id === "cancelar" && phase === "RECUSADA" && cancelKind !== "cancelar"))
    .map((action) => (action.id === "cancelar" ? { ...action, label: CANCEL_LABELS[cancelKind] } : action));
}

// Where the list offers "Vincular evento": orders still in progress. Closed
// ones are corrected by an admin from the OS itself.
const EVENT_LINK_PHASES = ["PENDENTE", "EM_PRODUCAO", "AGUARDANDO_RETIRADA", "AGUARDANDO_DEVOLUCAO", "ATRASADO"];
export const canLinkEvent = (phase) => EVENT_LINK_PHASES.includes(phase);

const BULK = {
  produzidas: { id: "produzidas", label: "Marcar como produzidas" },
  retiradas: { id: "retiradas", label: "Marcar como retiradas" },
  devolvidas: { id: "devolvidas", label: "Marcar como devolvidas" },
  imprimir: { id: "imprimir", label: "Imprimir selecionadas" },
};

const BULK_BY_PHASE = {
  EM_PRODUCAO: ["produzidas"],
  AGUARDANDO_RETIRADA: ["retiradas"],
  AGUARDANDO_DEVOLUCAO: ["devolvidas"],
  ATRASADO: ["devolvidas"],
};

export function bulkActionsFor(phase) {
  return [...(BULK_BY_PHASE[phase] || []), "imprimir"].map((key) => ({ ...BULK[key] }));
}
