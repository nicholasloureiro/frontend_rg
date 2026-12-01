import { toNumber } from "./money";
import { needsInstallments, normalizePaymentMethod } from "./paymentMethods";
import { phoneToApi } from "./phone";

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
  { sinalForms = [], itens = [], acessorios = [], draft = false, keepStoredSinal = false, otherPaid = 0 } = {}
) {
  const f = formData;
  // A draft must not wipe fields the attendant has not filled yet.
  const header = (value) => (draft ? value || undefined : value);
  // id/data come back from the ledger so the backend matches the same entry
  // (keeps its date) instead of creating a new one dated today.
  const pagamentos = (sinalForms || []).map((p) => ({
    amount: toNumber(p.amount),
    forma_pagamento: p.forma_pagamento || null,
    ...(needsInstallments(p.forma_pagamento) && p.parcelas ? { parcelas: Number(p.parcelas) } : {}),
    ...(p.id ? { id: p.id } : {}),
    ...(p.data ? { data: p.data } : {}),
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
      // null unlinks the event, in drafts too; a form that never loaded the
      // field (undefined) leaves the link alone.
      ...(f.eventId !== undefined ? { event_id: f.eventId } : {}),
      itens,
      acessorios,
      pagamento: {
        total: toNumber(f.total),
        // The production backend sets advance_payment = sinal.total on every
        // save, so the total is the amount paid (the sinal plus the
        // parcial/restante already in the ledger), and an untouched sinal
        // sends nothing. The new backend ignores it when a ledger exists.
        sinal: keepStoredSinal
          ? {}
          : { total: round2(toNumber(otherPaid) + pagamentos.reduce((sum, p) => sum + p.amount, 0)), pagamentos },
        restante: toNumber(f.restante),
      },
    },
    cliente: {
      nome: f.nome,
      cpf: f.isInfant ? null : digits(f.cpf),
      is_infant: f.isInfant === true,
      email: f.email,
      contatos: [{ tipo: "telefone", valor: phoneToApi(f.telefone) }],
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
      // Without this the server answers 409 for a CPF of another person: the
      // attendant has to pick "Usar este cliente" before the OS changes hands.
      ...(f.clienteExistenteId && !f.isInfant
        ? { id: f.clienteExistenteId, usar_cliente_existente: true }
        : {}),
    },
  };
}

const sinalRows = (forms) =>
  (Array.isArray(forms) ? forms : [])
    .map((f) => {
      const forma = normalizePaymentMethod(f?.forma_pagamento) || "";
      return {
        cents: Math.round(toNumber(f?.amount) * 100),
        forma,
        parcelas: needsInstallments(forma) ? Number(f?.parcelas) || 1 : 1,
      };
    })
    .filter((r) => r.cents !== 0 || r.forma !== "");

// Did the attendant leave the sinal as it was loaded? Then the save sends
// neither `pagamentos` nor `total`. The production backend replaces every sinal
// entry it receives (new id, date = now), which moved old sinais to the day of
// the edit, and overwrites advance_payment with sinal.total, which would drop
// the parcial/restante already paid. The new backend (reconcile_form_sinal)
// keeps ids and dates and ignores an exact echo of the loaded summary, but
// refuses the whole save when an echo it cannot recognise meets a ledger with
// parcial/restante/voucher or several methods. An empty sinal is a no-op on
// both and cannot block an unrelated edit.
export function sameSinal(loaded, current) {
  if (!Array.isArray(loaded)) return false;
  const a = sinalRows(loaded);
  const b = sinalRows(current);
  return (
    a.length === b.length &&
    a.every((r, i) => r.cents === b[i].cents && r.forma === b[i].forma && r.parcelas === b[i].parcelas)
  );
}
