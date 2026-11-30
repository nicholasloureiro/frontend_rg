import { toNumber } from "../../../utils/money";
import { parseLocalDate, formatMonthLabel } from "../../../utils/dateTime";

export const TRACO = "—";

const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const INT = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });
const UMA_CASA = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const ATE_UMA_CASA = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });
const SEMANA = ["dom.", "seg.", "ter.", "qua.", "qui.", "sex.", "sáb."];

const pad = (n) => String(n).padStart(2, "0");

// null/undefined/"" mean "not computed", which must never be shown as 0.
export function numeroOuNulo(valor) {
  if (valor === null || valor === undefined || valor === "") return null;
  if (typeof valor === "number") return Number.isFinite(valor) ? valor : null;
  return toNumber(valor);
}

export function formatBRL(valor) {
  const n = numeroOuNulo(valor);
  return n === null ? TRACO : BRL.format(n);
}

// Only the trend y-axis uses this: a few ticks need to stay short.
export function formatBRLCompacto(valor) {
  const n = numeroOuNulo(valor) ?? 0;
  const abs = Math.abs(n);
  if (abs >= 1_000_000) return `R$ ${ATE_UMA_CASA.format(n / 1_000_000)} mi`;
  if (abs >= 1000) return `R$ ${ATE_UMA_CASA.format(n / 1000)} mil`;
  return `R$ ${INT.format(n)}`;
}

export function formatPct(valor) {
  const n = numeroOuNulo(valor);
  return n === null ? TRACO : `${UMA_CASA.format(n)}%`;
}

export function formatPP(valor) {
  const n = numeroOuNulo(valor);
  return n === null ? TRACO : `${UMA_CASA.format(n)} p.p.`;
}

export function formatInt(valor) {
  const n = numeroOuNulo(valor);
  return n === null ? TRACO : INT.format(n);
}

export function formatDataCurta(iso) {
  const d = parseLocalDate(iso);
  return d ? `${pad(d.getDate())}/${pad(d.getMonth() + 1)}` : TRACO;
}

export function formatDataSemana(iso) {
  const d = parseLocalDate(iso);
  return d ? `${SEMANA[d.getDay()]}, ${pad(d.getDate())}/${pad(d.getMonth() + 1)}` : TRACO;
}

export function formatDataLonga(iso) {
  const d = parseLocalDate(iso);
  return d ? `${formatDataSemana(iso)}/${d.getFullYear()}` : TRACO;
}

export const formatMes = (iso) => formatMonthLabel(iso) || TRACO;

export const plural = (n, um, varios) => `${formatInt(n)} ${n === 1 ? um : varios}`;
