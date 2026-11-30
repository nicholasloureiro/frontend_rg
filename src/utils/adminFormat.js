import { toNumber } from "./money";

const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

// A missing amount must read "—", never "R$ 0,00": zero is a real value the
// shop could act on, absence is not.
export function moneyOrDash(value) {
  if (value === null || value === undefined || value === "") return "—";
  return BRL.format(toNumber(value));
}

export const formatBRL = (value) => BRL.format(toNumber(value));

export const formatCount = (n) => new Intl.NumberFormat("pt-BR").format(Number(n) || 0);

export const countLabel = (n, one, many) => `${formatCount(n)} ${Number(n) === 1 ? one : many}`;
