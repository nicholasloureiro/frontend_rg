import { toNumber } from "./money";

// Finalize and "Salvar Rascunho" used two hand-copied payload builders that
// drifted apart (the draft one divided every amount by 100). One builder keeps
// them in sync; `draft` only changes how blank header fields are sent.

const round2 = (n) => Math.round(n * 100) / 100;
const digits = (value) => String(value ?? "").replace(/\D/g, "");
const ADDRESS_KEYS = ["cep", "rua", "numero", "bairro", "complemento", "cidade"];

// `itens` / `acessorios` arrive ready (osMappers.itemsToPayload builds them
// from the item list).
export function buildServiceOrderPayload(
  formData,
  { sinalForms = [], itens = [], acessorios = [], draft = false } = {}
) {
  const f = formData;
  // A draft must not wipe fields the attendant has not filled yet.
  const header = (value) => (draft ? value || undefined : value);
  const pagamentos = (sinalForms || []).map((p) => ({
    amount: toNumber(p.amount),
    forma_pagamento: p.forma_pagamento || null,
  }));

  return {
    ordem_servico: {
      data_pedido: header(f.dataPedido),
      data_evento: header(f.dataEvento),
      data_retirada: header(f.dataRetirada),
      data_prova: header(f.dataProva),
      data_devolucao: header(f.dataDevolucao),
      ocasiao: header(f.ocasiao),
      modalidade: header(f.tipoPagamento),
      // Only sent when known: the list preselects whoever opens an OS with
      // no attendant, and a blank value must not clear a saved one.
      ...(f.employeeId ? { employee_id: f.employeeId } : {}),
      is_partnership: f.isPartnership || false,
      partnership_type: f.partnershipType || "",
      itens,
      acessorios,
      pagamento: {
        total: toNumber(f.total),
        sinal: {
          total: round2(pagamentos.reduce((sum, p) => sum + p.amount, 0)),
          pagamentos,
        },
        restante: toNumber(f.restante),
      },
    },
    cliente: {
      nome: f.nome,
      cpf: f.isInfant ? null : digits(f.cpf),
      is_infant: f.isInfant === true,
      email: f.email,
      contatos: [{ tipo: "telefone", valor: digits(f.telefone) }],
      // The address is optional; an all-blank one would be filed by the
      // server as a new address under a city named "".
      enderecos: ADDRESS_KEYS.some((k) => String(f[k] ?? "").trim() !== "")
        ? [
            {
              cep: f.cep,
              rua: f.rua,
              numero: f.numero,
              bairro: f.bairro,
              complemento: f.complemento,
              cidade: f.cidade,
            },
          ]
        : [],
    },
  };
}
