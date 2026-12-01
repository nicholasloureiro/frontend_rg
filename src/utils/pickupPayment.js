import { toNumber } from "./money";
import { formatCurrency } from "./format";

// The pickup dialog used to open at R$ 0,00 next to "R$ 404,50 restantes",
// close before validating and lose what was typed. These rules let it start
// filled, show the arithmetic live and point at the exact field to fix.

const round2 = (n) => Math.round(n * 100) / 100;

const toInput = (value) =>
  toNumber(value).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function initialPickupForms(remaining) {
  const value = toNumber(remaining);
  return [{ amount: value > 0 ? toInput(value) : "", forma_pagamento: "" }];
}

export function pickupSummary(forms, remaining) {
  const due = round2(toNumber(remaining));
  const informed = round2((forms || []).reduce((sum, f) => sum + toNumber(f.amount), 0));
  const diff = round2(due - informed);
  return { remaining: due, informed, missing: diff > 0 ? diff : 0, over: diff < 0 ? -diff : 0 };
}

const isBlank = (f) => String(f.amount ?? "").trim() === "" && !f.forma_pagamento;

export function validatePickup(forms, remaining) {
  const rows = (forms || []).map((f) => {
    if (isBlank(f)) return {};
    const error = {};
    if (toNumber(f.amount) <= 0) error.amount = "Informe o valor.";
    if (!f.forma_pagamento) error.forma_pagamento = "Escolha a forma de pagamento.";
    return error;
  });

  const filled = (forms || []).filter((f) => !isBlank(f));
  const { missing, over } = pickupSummary(filled, remaining);
  let total;
  if (filled.length === 0) total = "Informe o valor e a forma de pagamento.";
  // Half a cent of float noise is not a reason to block a pickup.
  else if (missing >= 0.01) total = `Faltam ${formatCurrency(missing)} para fechar o restante.`;
  else if (over >= 0.01) total = `O valor informado passa ${formatCurrency(over)} do restante.`;

  const ok = !total && rows.every((r) => Object.keys(r).length === 0);
  return {
    ok,
    errors: { rows, ...(total ? { total } : {}) },
    payments: filled.map((f) => ({ amount: round2(toNumber(f.amount)), forma_pagamento: f.forma_pagamento })),
  };
}
