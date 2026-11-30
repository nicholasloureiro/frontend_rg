import { toNumber } from "./money";
import { parseLocalDate } from "./dateTime";

export const VOUCHER_ORIGINS = [
  { value: "MANUAL", label: "Manual" },
  { value: "CREDITO_LOJA", label: "Crédito da loja (cláusula 7)" },
];

const ORIGIN_LABELS = {
  MANUAL: "Manual",
  CREDITO_LOJA: "Crédito da loja (cláusula 7)",
  CANCELAMENTO: "Cancelamento de OS",
};

export const originLabel = (origin) => (origin ? ORIGIN_LABELS[origin] || origin : "—");

// No "Expirado" option: the backend stores only ATIVO/UTILIZADO/CANCELADO and
// computes expiry, so filtering on it would return nothing.
export const VOUCHER_STATUS_FILTERS = [
  { value: "", label: "Todas" },
  { value: "ATIVO", label: "Ativo" },
  { value: "UTILIZADO", label: "Utilizado" },
  { value: "CANCELADO", label: "Cancelado" },
];

const STATES = {
  ativo: { key: "ativo", label: "Ativo", tone: "ok" },
  expirado: { key: "expirado", label: "Expirado", tone: "alert" },
  utilizado: { key: "utilizado", label: "Utilizado", tone: "muted" },
  cancelado: { key: "cancelado", label: "Cancelado", tone: "muted" },
};

const pad = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// Expiry is computed (backend spec: no stored "expirado"), so the screen
// derives it the same way: past expires_at with balance left. Cancelled wins
// over everything because a voided voucher can't come back by expiring.
export function voucherState(voucher, today) {
  const status = String(voucher?.status || "").toUpperCase();
  if (status === "CANCELADO") return STATES.cancelado;
  const balance = voucher?.balance;
  const hasBalance = balance !== undefined && balance !== null && balance !== "";
  if (status === "UTILIZADO" || (hasBalance && toNumber(balance) <= 0)) return STATES.utilizado;
  if (status === "EXPIRADO" || voucher?.is_expired === true) return STATES.expirado;
  const expires = parseLocalDate(voucher?.expires_at);
  if (expires && today && iso(expires) < today) return STATES.expirado;
  return STATES.ativo;
}

export function addMonthsIso(value, months) {
  const date = parseLocalDate(value);
  if (!date) return "";
  const target = new Date(date.getFullYear(), date.getMonth() + months, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(date.getDate(), lastDay));
  return iso(target);
}

export function validateVoucherForm(form, today) {
  const errors = {};
  if (!form.client && !String(form.clientName || "").trim()) {
    errors.client = "Escolha um cliente ou digite o nome de quem recebe o voucher.";
  }
  if (!String(form.amount ?? "").trim()) {
    errors.amount = "Informe o valor do voucher.";
  } else if (toNumber(form.amount) <= 0) {
    errors.amount = "O valor precisa ser maior que zero.";
  }
  if (!VOUCHER_ORIGINS.some((o) => o.value === form.origin)) {
    errors.origin = "Escolha a origem do voucher.";
  }
  if (form.expiresAt && today && form.expiresAt < today) {
    errors.expiresAt = "A validade não pode ser antes de hoje.";
  }
  return errors;
}

export function buildVoucherPayload(form) {
  const payload = {};
  if (form.client?.id) payload.client_id = form.client.id;
  else payload.client_name = String(form.clientName || "").trim();
  payload.amount = toNumber(form.amount).toFixed(2);
  payload.origin = form.origin;
  if (form.expiresAt) payload.expires_at = form.expiresAt;
  const notes = String(form.notes || "").trim();
  if (notes) payload.notes = notes;
  return payload;
}

export function normalizeVoucherList(data) {
  if (Array.isArray(data)) {
    return { rows: data, count: data.length, page: 1, totalPages: 1, totals: null };
  }
  const rows = Array.isArray(data?.results) ? data.results : [];
  const t = data?.totals;
  const hasTotals = t && ["emitido", "utilizado", "saldo"].every((k) => t[k] !== undefined && t[k] !== null);
  return {
    rows,
    count: Number.isFinite(Number(data?.count)) ? Number(data.count) : rows.length,
    page: Number(data?.page) || 1,
    totalPages: Number(data?.total_pages) || 1,
    totals: hasTotals
      ? { emitido: toNumber(t.emitido), utilizado: toNumber(t.utilizado), saldo: toNumber(t.saldo) }
      : null,
  };
}

// A voucher keeps usable balance only while ATIVO (the backend flips it to
// UTILIZADO at zero), so "somente com saldo" is a server-side status filter:
// filtering the loaded page would contradict the server's count and pager.
export const onlyBalanceAllowed = (status) => status === "" || status === "ATIVO";

export function voucherListParams({ search, status, onlyBalance, page, pageSize }) {
  const useBalance = onlyBalance && onlyBalanceAllowed(status);
  return { search, status: useBalance ? "ATIVO" : status, page, page_size: pageSize };
}
