import { toNumber } from "./money";
import { formatCurrency } from "./format";

// The fine depends on the contract the order was signed under (the previous
// text retains 30%, the current one 50%; the backend keeps the percent on each
// version). The dialog and the contract view read it from the API instead of
// a fixed "Cláusula 3 … 50%" line, which was wrong for legacy orders.

export function contractVersionLabel(contract) {
  if (!contract) return null;
  const version = Number(contract.version);
  const title = String(contract.title || "").trim();
  // Version 0 is the contract printed before the system; its title says so.
  if (!(version > 0)) return title || null;
  return [`Contrato versão ${version}`, title].filter(Boolean).join(" · ");
}

const CANCEL_WORDS = /desist|cancel/i;

export function cancellationClause(contract) {
  const clauses = Array.isArray(contract?.clauses) ? contract.clauses : [];
  return clauses.find((c) => CANCEL_WORDS.test(`${c?.titulo || ""} ${c?.texto || ""}`)) || null;
}

const percentOf = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

export function cancellationRule({ preview, contract } = {}) {
  // The preview only reports a percent when the fine applies (< 30 days);
  // the contract carries it always.
  const fromPreview = percentOf(preview?.multa_percentual);
  const percent = percentOf(contract?.multa_cancelamento_percentual) ?? (fromPreview > 0 ? fromPreview : null);
  const version = preview?.contrato_versao;
  const label =
    contractVersionLabel(contract) ||
    (version !== null && version !== undefined ? contractVersionLabel({ version, title: "" }) : null);
  const clause = cancellationClause(contract);
  // After pickup the rental happened: the API suggests no credit and keeps the money paid.
  if (preview?.ja_retirada === true) {
    return {
      label,
      text: "O cliente já retirou a roupa: não há crédito automático da cláusula 3. A loja retém o valor pago; informe um voucher só se foi combinado com o cliente.",
      clause,
    };
  }
  if (percent === null) {
    return { label, text: "Valores calculados pela cláusula de cancelamento do contrato desta OS.", clause };
  }
  const rule = `desistência com menos de 30 dias da retirada retém multa de ${percent}% do valor total; o restante vira crédito.`;
  return { label, text: label ? `${label}: ${rule}` : rule.charAt(0).toUpperCase() + rule.slice(1), clause };
}

// Money compared in cents: 0.1 + 0.2 must equal 0.3 at the voucher cap.
const cents = (value) => Math.round(toNumber(value) * 100);
const fromCents = (c) => c / 100;

export function cancellationDefaults(preview, { valorPago = 0 } = {}) {
  if (!preview) {
    const pago = toNumber(valorPago);
    return {
      valorPago: pago,
      voucher: pago,
      multaSugerida: 0,
      multaPercentual: 0,
      estorno: 0,
      generateVoucher: true,
      hasSuggestion: false,
      diasAteRetirada: null,
      voucherExpiraEm: null,
      jaRetirada: false,
    };
  }
  const dias = preview.dias_ate_retirada;
  return {
    valorPago: toNumber(preview.valor_pago),
    voucher: toNumber(preview.voucher_sugerido),
    multaSugerida: toNumber(preview.multa_sugerida),
    multaPercentual: toNumber(preview.multa_percentual),
    estorno: 0,
    generateVoucher: true,
    hasSuggestion: true,
    diasAteRetirada: dias === null || dias === undefined ? null : Number(dias),
    voucherExpiraEm: preview.voucher_expira_em || null,
    jaRetirada: preview.ja_retirada === true,
  };
}

// Clause-3 credit for a given estorno. The estorno is money already returned,
// so it comes out of the credit first; the fine only shrinks once the credit
// is used up. Without a preview defaults.voucher is everything paid, which
// gives the backend's own rule (paid − estorno).
export function suggestedVoucher(defaults, estorno = 0) {
  return fromCents(Math.max(0, cents(defaults.voucher) - cents(estorno)));
}

export function validateCancellation(state, { isAdmin }) {
  const errors = {};
  const pago = cents(state.valorPago);
  const estorno = cents(state.estorno);
  const voucher = cents(state.voucher);

  if (state.reasonId === "" || state.reasonId === null || state.reasonId === undefined) {
    errors.reason = "Escolha o motivo do cancelamento.";
  }

  if (estorno < 0) {
    errors.estorno = "O estorno não pode ser negativo.";
  } else if (estorno > 0 && !isAdmin) {
    errors.estorno = "Só o administrador pode lançar estorno.";
  } else if (estorno > pago) {
    errors.estorno = `O estorno pode ser no máximo ${formatCurrency(fromCents(pago))}.`;
  } else if (estorno > 0 && !state.estornoMethod) {
    errors.estornoMethod = "Escolha a forma do estorno.";
  }

  // The backend accepts any voucher from any user, so the attendant limit has
  // to hold here: only the admin may drop or change the clause-3 credit.
  if (!isAdmin && !state.generateVoucher) {
    errors.voucher = "Só o administrador pode dispensar o voucher.";
  } else if (
    !isAdmin &&
    state.suggestedVoucher !== undefined &&
    cents(state.voucher) !== cents(state.suggestedVoucher)
  ) {
    errors.voucher = "Só o administrador pode alterar o valor do voucher.";
  } else if (state.generateVoucher) {
    const cap = Math.max(0, pago - estorno);
    if (voucher < 0) {
      errors.voucher = "O voucher não pode ser negativo.";
    } else if (voucher > cap) {
      errors.voucher = `O voucher pode ser no máximo ${formatCurrency(fromCents(cap))} (pago menos estorno).`;
    }
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export function buildCancelPayload(state) {
  const payload = { reason_id: state.reasonId };
  const justification = (state.justification || "").trim();
  if (justification) payload.justification = justification;
  payload.generate_voucher = Boolean(state.generateVoucher);
  if (state.generateVoucher) payload.voucher_amount = fromCents(cents(state.voucher));
  const estorno = cents(state.estorno);
  if (estorno > 0) {
    payload.estorno = { amount: fromCents(estorno), forma_pagamento: state.estornoMethod };
  }
  return payload;
}

export function multaRetida(state) {
  const voucher = state.generateVoucher ? cents(state.voucher) : 0;
  return fromCents(Math.max(0, cents(state.valorPago) - cents(state.estorno) - voucher));
}

export function cancelConfirmLabel(orderId, state) {
  const voucher = state.generateVoucher ? cents(state.voucher) : 0;
  if (voucher > 0) {
    return `Cancelar OS #${orderId} e gerar voucher de ${formatCurrency(fromCents(voucher))}`;
  }
  return `Cancelar OS #${orderId}`;
}

export function pickupDaysText(dias) {
  if (dias === null || dias === undefined) return "OS sem data de retirada";
  if (dias < 0) {
    const n = Math.abs(dias);
    return `A data de retirada passou há ${n} ${n === 1 ? "dia" : "dias"}`;
  }
  if (dias === 0) return "A retirada é hoje";
  const prefix = dias === 1 ? "Falta 1 dia" : `Faltam ${dias} dias`;
  return `${prefix} para a retirada${dias < 30 ? " (menos de 30)" : ""}`;
}
