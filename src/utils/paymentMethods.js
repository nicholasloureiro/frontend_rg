import { toNumber } from "./money";

// Canonical lowercase keys. Older screens wrote "PIX"/"CREDITO" and free text,
// so every read goes through normalizePaymentMethod before grouping or labelling.
export const PAYMENT_METHODS = [
  "pix",
  "dinheiro",
  "credito",
  "debito",
  "transferencia",
  "voucher",
];

const LABELS = {
  pix: "Pix",
  dinheiro: "Dinheiro",
  credito: "Crédito",
  debito: "Débito",
  transferencia: "Transferência",
  voucher: "Voucher",
  link: "Link",
  // Display-only bucket for entries recorded without a method.
  "nao informado": "Não informado",
};

const ALIASES = {
  "cartao de credito": "credito",
  "cartao credito": "credito",
  "credito a vista": "credito",
  credit: "credito",
  "cartao de debito": "debito",
  "cartao debito": "debito",
  debit: "debito",
  especie: "dinheiro",
  cash: "dinheiro",
  "transferencia bancaria": "transferencia",
  ted: "transferencia",
  doc: "transferencia",
  "link de pagamento": "link",
  "link pagamento": "link",
};

const stripAccents = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "");

export function normalizePaymentMethod(raw) {
  if (raw === null || raw === undefined) return null;
  const key = stripAccents(String(raw))
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ");
  if (key === "") return null;
  return ALIASES[key] || key;
}

export function splitPaymentMethods(value) {
  if (value === null || value === undefined) return [];
  const parts = Array.isArray(value) ? value : String(value).split(/[,;+/]/);
  const out = [];
  for (const part of parts) {
    const key = normalizePaymentMethod(part);
    if (key && !out.includes(key)) out.push(key);
  }
  return out;
}

export const needsInstallments = (method) =>
  normalizePaymentMethod(method) === "credito";

export const INSTALLMENT_OPTIONS = Array.from({ length: 12 }, (_, i) => ({
  value: i + 1,
  label: `${i + 1}x`,
}));

export function paymentMethodLabel(method, parcelas) {
  const key = normalizePaymentMethod(method);
  if (!key) return "Não informado";
  const base = LABELS[key] || key.charAt(0).toUpperCase() + key.slice(1);
  const n = Number(parcelas);
  if (key === "credito" && Number.isInteger(n) && n > 1) return `${base} ${n}x`;
  return base;
}

export const paymentMethodOptions = () =>
  PAYMENT_METHODS.map((key) => ({ value: key, label: LABELS[key] }));

// The API records "link" (payment link) entries, so the finance filter must offer
// it; the entry forms do not, because nobody launches a link payment by hand.
const FILTER_METHODS = [...PAYMENT_METHODS.filter((key) => key !== "voucher"), "link", "voucher"];

export const paymentMethodFilterOptions = () =>
  FILTER_METHODS.map((key) => ({ value: key, label: LABELS[key] }));

// Reports used to show "PIX" and "pix" as two rows; merging by canonical key
// fixes that. Rounded to cents so 0.1 + 0.2 shows as 0,30.
export function mergeTotalsByMethod(totals) {
  const out = {};
  if (!totals || typeof totals !== "object") return out;
  for (const [method, amount] of Object.entries(totals)) {
    const key = normalizePaymentMethod(method) || "nao informado";
    out[key] = Math.round(((out[key] || 0) + toNumber(amount)) * 100) / 100;
  }
  return out;
}
