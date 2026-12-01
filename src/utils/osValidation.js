import { cpfError } from "./cpf";

// Validation of one wizard step, out of the 2k-line page so it can be tested.
// Only the Cliente and Pagamento steps have required fields; item fields are
// optional since 0dca252.

const blank = (value) => String(value ?? "").trim() === "";
const ADDRESS_FIELDS = ["cep", "rua", "numero", "bairro", "complemento"];

function validateCliente(v) {
  const errors = {};
  if (blank(v.nome)) errors.nome = "Nome é obrigatório";
  if (blank(v.telefone)) errors.telefone = "Telefone é obrigatório";
  if (!v.isInfant) {
    const message = cpfError(v.cpf);
    if (message) errors.cpf = message;
  }
  // The address is optional (the contract prints "—"), but the server files
  // an address under its city, so a started address needs one.
  if (ADDRESS_FIELDS.some((f) => !blank(v[f])) && blank(v.cidade)) {
    errors.cidade = "Informe a cidade para salvar o endereço, ou deixe o endereço em branco";
  }
  return errors;
}

const amountOf = (value) => parseFloat(String(value ?? "").replace(",", ".")) || 0;

function validatePagamento(v, { items = [], sinalForms = [] }) {
  const errors = {};
  const isVenda = v.tipoPagamento === "Venda";
  if (blank(v.dataPedido)) errors.dataPedido = "Data do pedido é obrigatória";
  if (!isVenda) {
    // No event check: the event is optional and its date comes with it
    // (the update stores event_id, never a loose date).
    if (blank(v.dataDevolucao)) errors.dataDevolucao = "Data da devolução é obrigatória";
  }
  if (blank(v.dataRetirada)) errors.dataRetirada = "Data da retirada é obrigatória";
  // ISO dates compare correctly as strings.
  if (!isVenda && !blank(v.dataEvento) && !blank(v.dataRetirada) && v.dataRetirada > v.dataEvento) {
    errors.dataRetirada = "A data de retirada não pode ser maior que a data do evento";
  }
  if (blank(v.tipoPagamento)) errors.tipoPagamento = "Modalidade é obrigatória";
  if (v.tipoPagamento === "Aluguel + Venda" && !items.some((i) => i.venda)) {
    errors.itensVendidos = "Selecione pelo menos um item vendido";
  }
  // A partnership OS may close at R$ 0,00 (admin-only toggle).
  if (v.isPartnership) {
    if (parseFloat(v.total) < 0) errors.total = "Total não pode ser negativo";
  } else if (blank(v.total) || parseFloat(v.total) <= 0) {
    errors.total = "Total deve ser maior que zero";
  }

  const sinalTotal = (sinalForms || []).reduce((sum, f) => sum + amountOf(f.amount), 0);
  if (sinalTotal > 0) {
    if (sinalTotal > (parseFloat(v.total) || 0)) {
      errors.sinal = "Soma dos sinais não pode exceder o total";
    }
    (sinalForms || []).forEach((f, i) => {
      if (amountOf(f.amount) > 0 && blank(f.forma_pagamento)) {
        errors[`sinalForma_${i}`] = "Forma de pagamento é obrigatória";
      }
    });
  }
  return errors;
}

export function validateOsStep(step, values, context = {}) {
  if (step === 0) return validateCliente(values || {});
  if (step === 5) return validatePagamento(values || {}, context);
  return {};
}

// Stepper click: going back is free; going forward first has to clear the
// current step, as Próximo does.
export const stepAfterJump = (current, target, currentErrors) =>
  target <= current || Object.keys(currentErrors || {}).length === 0 ? target : current;
