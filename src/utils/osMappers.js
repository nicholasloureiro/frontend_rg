import {
  ACCESSORIES,
  SUIT_TYPES,
  createItem,
  isItemEmpty,
  isSuitType,
  itemsReducer,
} from "./osItems";
import { buildServiceOrderPayload } from "./osPayload";

// Loading an OS and saving it lived inside OrdemServico.jsx, interleaved with
// React state. Keeping both directions here lets the fixtures in
// __tests__/fixtures (shaped like GET service-orders/<id>/) pin the round trip.

// Turns the detail response into the form state of the OS wizard (client,
// dates, payment). Items come from orderToItems.
export function orderToForm(order) {
  const client = order.client || {};
  const contact = client.contacts?.[0] || {};
  const address = client.addresses?.[0] || {};
  const city = address.cidade || {};

  // Stored phones carry the 55 prefix without "+"; PhoneInput wants E.164.
  let telefoneFormatado = "";
  if (contact.phone) {
    telefoneFormatado = contact.phone.startsWith("+")
      ? contact.phone
      : `+55${contact.phone.substring(2)}`;
  }

  const os = order.ordem_servico || {};
  const modalidade = os.modalidade || "Aluguel";

  const isInfantClient =
    client.is_infant === true || (client.cpf && client.cpf.startsWith("CRIANCA-"));

  const pagamento = os.pagamento || {};

  return {
    nome: client.name || "",
    telefone: telefoneFormatado,
    email: contact.email || "",
    cpf: isInfantClient ? "" : client.cpf || "",
    isInfant: isInfantClient,
    cep: address.cep || "",
    rua: address.rua || "",
    numero: address.numero || "",
    bairro: address.bairro || "",
    complemento: address.complemento || "",
    cidade: city.name || "",

    dataPedido: order.order_date || os.data_pedido || "",
    dataEvento: os.data_evento || order.event_date || "",
    ocasiao: os.ocasiao || order.occasion || "",
    tipoPagamento: modalidade,
    formaPagamento: os.forma_pagamento || pagamento.forma_pagamento || "",
    total:
      (pagamento.total ?? order.total_value ?? "") !== ""
        ? String(pagamento.total ?? order.total_value)
        : "",
    sinal:
      pagamento.sinal && typeof pagamento.sinal === "number"
        ? String(pagamento.sinal)
        : (pagamento.sinal ?? order.advance_payment ?? "") !== ""
        ? String(pagamento.sinal ?? order.advance_payment)
        : "",
    sinalForms:
      pagamento.sinal && Array.isArray(pagamento.sinal.pagamentos)
        ? pagamento.sinal.pagamentos.map((p) => ({
            amount: p.amount != null ? String(p.amount) : "",
            forma_pagamento: p.forma_pagamento || "",
          }))
        : pagamento.sinal != null && typeof pagamento.sinal !== "object"
        ? [
            {
              amount: String(pagamento.sinal),
              forma_pagamento: pagamento.forma_pagamento || "",
            },
          ]
        : order.advance_payment
        ? [
            {
              amount: String(order.advance_payment),
              forma_pagamento: pagamento.forma_pagamento || "",
            },
          ]
        : [{ amount: "", forma_pagamento: "" }],
    restante:
      (pagamento.restante ?? order.remaining_payment ?? "") !== ""
        ? String(pagamento.restante ?? order.remaining_payment)
        : "",
    dataRetirada: os.data_retirada || order.retirada_date || "",
    dataProva: os.data_prova || null,
    dataDevolucao: os.data_devolucao || order.devolucao_date || "",
    isPartnership: os.is_partnership || false,
    partnershipType: os.partnership_type || "",
  };
}

const text = (v) => (v === null || v === undefined ? "" : String(v));
const hasText = (v) => text(v).trim() !== "";
// Stock products come back as "calça" (spreadsheet spelling); the form only
// knows the plain key.
const normalizeTipo = (tipo) =>
  text(tipo).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

function apiToItem(raw) {
  const tipo = normalizeTipo(raw.tipo);
  const common = {
    cor: text(raw.cor),
    marca: text(raw.marca),
    venda: !!raw.venda,
    ...(raw.id !== undefined ? { id: raw.id } : {}),
  };
  if (tipo === "paleto" || tipo === "camisa") {
    return createItem(tipo, {
      ...common,
      numero: text(raw.numero),
      manga: text(raw.manga),
      ajuste: text(raw.ajuste),
      ajusteAtivo: hasText(raw.ajuste),
      extras: text(raw.extras),
    });
  }
  if (tipo === "calca") {
    return createItem(tipo, {
      ...common,
      numero: text(raw.numero),
      cintura: text(raw.cintura),
      perna: text(raw.perna),
      ajusteCintura: text(raw.ajuste_cintura),
      ajusteCinturaAtivo: hasText(raw.ajuste_cintura),
      ajusteComprimento: text(raw.ajuste_comprimento),
      ajusteComprimentoAtivo: hasText(raw.ajuste_comprimento),
      extras: text(raw.extras),
      // A saved colour is a decision; only an empty calça follows the paletó.
      seguePaleto: !hasText(raw.cor) && !hasText(raw.marca),
    });
  }
  if (tipo === "colete") {
    // Written as descricao under acessorios, read back as extras under itens.
    return createItem(tipo, {
      ...common,
      numero: text(raw.numero),
      descricao: text(raw.extras ?? raw.descricao),
    });
  }
  return createItem(tipo, {
    ...common,
    numero: text(raw.numero || raw.comprimento),
    descricao: text(raw.descricao),
    extensor: !!raw.extensor,
  });
}

// Every item of the OS, in the order the API returned them.
export function orderToItems(order) {
  const os = order?.ordem_servico || {};
  const raw = [
    ...(Array.isArray(os.itens) ? os.itens : []),
    ...(Array.isArray(os.acessorios) ? os.acessorios : []),
  ];
  return itemsReducer([], { type: "hydrate", items: raw.map(apiToItem) });
}

function soldFlag(modalidade, item) {
  if (modalidade === "Venda") return true;
  if (modalidade === "Aluguel + Venda") return !!item.venda;
  return false;
}

function suitToPayload(item, venda) {
  const base = { tipo: item.tipo, numero: item.numero, cor: item.cor };
  if (item.tipo === "calca") {
    return {
      ...base,
      cintura: item.cintura,
      perna: item.perna,
      marca: item.marca,
      ajuste_cintura: item.ajusteCinturaAtivo ? item.ajusteCintura : "",
      ajuste_comprimento: item.ajusteComprimentoAtivo ? item.ajusteComprimento : "",
      extras: item.extras,
      venda,
      conjunto: item.conjunto,
    };
  }
  return {
    ...base,
    manga: item.manga,
    marca: item.marca,
    ...(item.tipo === "paleto" ? { ajuste: item.ajusteAtivo ? item.ajuste : "" } : {}),
    extras: item.extras,
    venda,
    conjunto: item.conjunto,
  };
}

function accessoryToPayload(item, venda) {
  switch (item.tipo) {
    case "passante":
      return { tipo: item.tipo, cor: item.cor, extensor: item.extensor, descricao: item.descricao, venda };
    case "cinto":
      return {
        tipo: item.tipo,
        cor: item.cor,
        numero: item.numero,
        marca: item.marca,
        descricao: item.descricao,
        venda,
      };
    case "sapato":
      return {
        tipo: item.tipo,
        cor: item.cor,
        descricao: item.descricao,
        marca: item.marca,
        numero: item.numero,
        venda,
      };
    default:
      return { tipo: item.tipo, cor: item.cor, descricao: item.descricao, venda };
  }
}

const SUIT_ORDER = Object.fromEntries(SUIT_TYPES.map((t, i) => [t, i]));
const ACCESSORY_ORDER = Object.fromEntries(ACCESSORIES.map((a, i) => [a.key, i]));

// Suit pieces go out grouped by conjunto (paletó, camisa, calça inside each),
// the order the printed OS lists them; accessories in catalogue order.
export function itemsToPayload(items, modalidade) {
  const settled = itemsReducer([], { type: "hydrate", items });
  const itens = settled
    .filter((i) => isSuitType(i.tipo))
    .map((item) => ({ item, venda: soldFlag(modalidade, item) }))
    // An empty piece would become a blank product row; a sold one still
    // carries information (the sale).
    .filter(({ item, venda }) => venda || !isItemEmpty(item))
    .sort(
      (a, b) =>
        a.item.conjunto - b.item.conjunto || SUIT_ORDER[a.item.tipo] - SUIT_ORDER[b.item.tipo]
    )
    .map(({ item, venda }) => suitToPayload(item, venda));
  const acessorios = settled
    .filter((i) => !isSuitType(i.tipo) && i.tipo in ACCESSORY_ORDER)
    .sort((a, b) => ACCESSORY_ORDER[a.tipo] - ACCESSORY_ORDER[b.tipo])
    .map((item) => accessoryToPayload(item, soldFlag(modalidade, item)));
  return { itens, acessorios };
}

// Same payload for "Finalizar OS" and "Salvar Rascunho"; `draft` only hides
// blank header fields so a draft never wipes what is already saved.
export function buildOsPayload({ form, items = [], sinalForms = [], draft = false }) {
  return buildServiceOrderPayload(form, {
    sinalForms,
    ...itemsToPayload(items, form.tipoPagamento),
    draft,
  });
}
