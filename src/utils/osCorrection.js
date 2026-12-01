import { validateOsStep } from "./osValidation";

// "Salvar e voltar ao contrato" fixes one thing on an OS that may be a fresh
// Triagem draft (no dates, total 0) or years old (retirada after the event,
// refused at R$ 0). Running the whole wizard's rules there blocked a jacket
// colour fix behind unrelated Pagamento errors, so only the steps the
// attendant actually opened are checked, plus what the server itself refuses.

const PAGAMENTO = 5;

// The server saves a draft with blanks, and old closed orders keep the dates
// they were signed with; neither needs these to be filled or ordered.
const DATE_KEYS = ["dataPedido", "dataRetirada", "dataDevolucao"];

export function validateCorrection(
  values,
  { visited = [], draft = false, closed = false, sinalForms = [], items = [], extraErrors = {} } = {}
) {
  const steps = [...new Set(visited)].sort((a, b) => a - b);
  for (const step of steps) {
    const errors = { ...validateOsStep(step, values, { items, sinalForms }), ...(extraErrors[step] || {}) };
    if (step === PAGAMENTO) {
      if (draft || closed) DATE_KEYS.forEach((key) => delete errors[key]);
      // A strict save still refuses R$ 0 outside a partnership; a draft does not.
      if (draft) delete errors.total;
    }
    if (Object.keys(errors).length > 0) return { step, errors };
  }
  return null;
}

// Without the Pagamento step open, nothing about money changed: leaving it out
// keeps the server's total and ledger checks (R$ 0 legacy totals, a CANCELADA
// retained amount) from refusing a name or item fix.
export function correctionPayload(payload, visited = []) {
  if (visited.includes(PAGAMENTO)) return payload;
  const { pagamento: _omitted, ...ordemServico } = payload.ordem_servico || {};
  return { ...payload, ordem_servico: ordemServico };
}
