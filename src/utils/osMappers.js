import { ACCESSORIES, selectedAccessoryKeys } from "./osItems";
import { buildServiceOrderPayload } from "./osPayload";

// Loading an OS and saving it lived inside OrdemServico.jsx, interleaved with
// React state. Keeping both directions here lets the fixtures in
// __tests__/fixtures (shaped like GET service-orders/<id>/) pin the round trip.

// Turns the detail response into the flat form state of the OS wizard.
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
  const itens = Array.isArray(os.itens) ? os.itens : [];
  const acessorios = Array.isArray(os.acessorios) ? os.acessorios : [];

  const findItem = (tipo) => itens.find((i) => i.tipo === tipo) || {};
  const findAcessorio = (tipo) => acessorios.find((a) => a.tipo === tipo) || {};

  const paleto = findItem("paleto");
  const camisa = findItem("camisa");
  const calca = findItem("calca");
  // Colete is written under acessorios but the API returns it under itens.
  const colete = findItem("colete");

  const suspensorio = findAcessorio("suspensorio");
  const passante = findAcessorio("passante");
  const lenco = findAcessorio("lenco");
  const gravata = findAcessorio("gravata");
  const cinto = findAcessorio("cinto");
  const sapato = findAcessorio("sapato");
  const meia = findAcessorio("meia");
  const presentes = { suspensorio, passante, lenco, gravata, cinto, sapato, meia, colete };

  const modalidade = os.modalidade || "Aluguel";
  const itensVendidos =
    modalidade === "Aluguel + Venda"
      ? [
          ...itens.filter((i) => i.venda).map((i) => i.tipo),
          ...acessorios.filter((a) => a.venda).map((a) => a.tipo),
        ]
      : modalidade === "Venda"
      ? [
          "paleto",
          "camisa",
          "calca",
          ...ACCESSORIES.filter((a) => presentes[a.key].tipo).map((a) => a.key),
        ]
      : [];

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

    itensVendidos,

    incluirPaleto: !!paleto.tipo,
    paletoNumero: paleto.numero || "",
    paletoCor: paleto.cor || "",
    paletoManga: paleto.manga || "",
    paletoMarca: paleto.marca ? String(paleto.marca) : "",
    paletoAjuste: !!(paleto.ajuste && String(paleto.ajuste).trim() !== ""),
    paletoAjusteValor: paleto.ajuste ? String(paleto.ajuste) : "",
    paletoExtras: paleto.extras || "",

    incluirCamisa: !!camisa.tipo,
    camisaNumero: camisa.numero || "",
    camisaCor: camisa.cor || "",
    camisaManga: camisa.manga || "",
    camisaMarca: camisa.marca ? String(camisa.marca) : "",
    camisaExtras: camisa.extras || "",

    incluirCalca: !!calca.tipo,
    calcaNumero: calca.numero || "",
    calcaCor: calca.cor || "",
    calcaCintura: calca.cintura || "",
    calcaPerna: calca.perna || "",
    calcaMarca: calca.marca ? String(calca.marca) : "",
    calcaAjusteCos: !!(calca.ajuste_cintura && String(calca.ajuste_cintura).trim() !== ""),
    calcaAjusteComprimento: !!(
      calca.ajuste_comprimento && String(calca.ajuste_comprimento).trim() !== ""
    ),
    calcaAjusteCosValor: calca.ajuste_cintura ? String(calca.ajuste_cintura) : "",
    calcaAjusteComprimentoValor: calca.ajuste_comprimento
      ? String(calca.ajuste_comprimento)
      : "",
    calcaExtras: calca.extras || "",

    suspensorio: !!suspensorio.tipo,
    suspensorioCor: suspensorio.cor || "",
    suspensorioDescricao: suspensorio.descricao || "",
    passante: !!passante.tipo,
    passanteCor: passante.cor || "",
    passanteExtensor: !!passante.extensor,
    passanteDescricao: passante.descricao || "",
    lenco: !!lenco.tipo,
    lencoCor: lenco.cor || "",
    lencoDescricao: lenco.descricao || "",
    gravata: !!gravata.tipo,
    gravataDescricao: gravata.descricao || "",
    gravataCor: gravata.cor || "",
    cinto: !!cinto.tipo,
    cintoCor: cinto.cor || "",
    cintoComprimento: cinto.numero || cinto.comprimento || "",
    cintoMarca: cinto.marca ? String(cinto.marca) : "",
    cintoDescricao: cinto.descricao || "",
    sapato: !!sapato.tipo,
    sapatoDescricao: sapato.descricao || "",
    sapatoCor: sapato.cor || "",
    sapatoNumero: sapato.numero || "",
    sapatoMarca: sapato.marca ? String(sapato.marca) : "",
    meia: !!meia.tipo,
    meiaCor: meia.cor || "",
    meiaDescricao: meia.descricao || "",
    colete: !!colete.tipo,
    coleteNumero: colete.numero || "",
    coleteCor: colete.cor || "",
    coleteDescricao: colete.extras || "",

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

// Which item types go out with venda=true, from the modalidade.
export function soldTypesFromForm(form) {
  const modalidade = form.tipoPagamento;
  if (modalidade === "Venda") {
    return [
      ...(form.incluirPaleto ? ["paleto"] : []),
      ...(form.incluirCamisa ? ["camisa"] : []),
      ...(form.incluirCalca ? ["calca"] : []),
      ...selectedAccessoryKeys(form),
    ];
  }
  if (modalidade === "Aluguel + Venda") return form.itensVendidos || [];
  return [];
}

// Same payload for "Finalizar OS" and "Salvar Rascunho"; `draft` only hides
// blank header fields so a draft never wipes what is already saved.
export function buildOsPayload({ form, sinalForms = [], draft = false }) {
  return buildServiceOrderPayload(form, {
    sinalForms,
    itensVendidos: soldTypesFromForm(form),
    draft,
  });
}
