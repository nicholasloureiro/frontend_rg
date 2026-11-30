import { toNumber } from "./money";

// Finalize and "Salvar Rascunho" used two hand-copied payload builders that
// drifted apart (the draft one divided every amount by 100). One builder keeps
// them in sync; `draft` only changes how blank header fields are sent.

const round2 = (n) => Math.round(n * 100) / 100;
const digits = (value) => String(value ?? "").replace(/\D/g, "");

// No item field is mandatory any more, so an included paletó/camisa/calça may
// carry nothing at all; sending it would create a blank product row. A sold
// item is kept anyway: the sale itself is the information, and dropping it let
// "Aluguel + Venda" save with no sold item.
const ITEM_CONTENT_FIELDS = [
  "numero",
  "cor",
  "manga",
  "marca",
  "ajuste",
  "extras",
  "cintura",
  "perna",
  "ajuste_cintura",
  "ajuste_comprimento",
];
const hasContent = (item) =>
  item.venda === true ||
  ITEM_CONTENT_FIELDS.some((k) => String(item[k] ?? "").trim() !== "");

function buildItens(f, vendidos) {
  const venda = (tipo) => vendidos.includes(tipo);
  const itens = [
    ...(f.incluirPaleto
      ? [
          {
            tipo: "paleto",
            numero: f.paletoNumero,
            cor: f.paletoCor,
            manga: f.paletoManga,
            marca: f.paletoMarca,
            ajuste: f.paletoAjuste ? f.paletoAjusteValor : "",
            extras: f.paletoExtras,
            venda: venda("paleto"),
          },
        ]
      : []),
    ...(f.incluirCamisa
      ? [
          {
            tipo: "camisa",
            numero: f.camisaNumero,
            cor: f.camisaCor,
            manga: f.camisaManga,
            marca: f.camisaMarca,
            extras: f.camisaExtras,
            venda: venda("camisa"),
          },
        ]
      : []),
    ...(f.incluirCalca
      ? [
          {
            tipo: "calca",
            numero: f.calcaNumero,
            cor: f.calcaCor,
            cintura: f.calcaCintura,
            perna: f.calcaPerna,
            marca: f.calcaMarca,
            ajuste_cintura: f.calcaAjusteCos ? f.calcaAjusteCosValor : "",
            ajuste_comprimento: f.calcaAjusteComprimento
              ? f.calcaAjusteComprimentoValor
              : "",
            extras: f.calcaExtras,
            venda: venda("calca"),
          },
        ]
      : []),
  ];
  return itens.filter(hasContent);
}

function buildAcessorios(f, vendidos) {
  const venda = (tipo) => vendidos.includes(tipo);
  return [
    ...(f.suspensorio
      ? [
          {
            tipo: "suspensorio",
            cor: f.suspensorioCor,
            descricao: f.suspensorioDescricao,
            venda: venda("suspensorio"),
          },
        ]
      : []),
    ...(f.passante
      ? [
          {
            tipo: "passante",
            cor: f.passanteCor,
            extensor: f.passanteExtensor,
            descricao: f.passanteDescricao,
            venda: venda("passante"),
          },
        ]
      : []),
    ...(f.lenco
      ? [
          {
            tipo: "lenco",
            cor: f.lencoCor,
            descricao: f.lencoDescricao,
            venda: venda("lenco"),
          },
        ]
      : []),
    ...(f.gravata
      ? [
          {
            tipo: "gravata",
            cor: f.gravataCor,
            descricao: f.gravataDescricao,
            venda: venda("gravata"),
          },
        ]
      : []),
    ...(f.cinto
      ? [
          {
            tipo: "cinto",
            cor: f.cintoCor,
            numero: f.cintoComprimento,
            marca: f.cintoMarca,
            descricao: f.cintoDescricao,
            venda: venda("cinto"),
          },
        ]
      : []),
    ...(f.sapato
      ? [
          {
            tipo: "sapato",
            cor: f.sapatoCor,
            descricao: f.sapatoDescricao,
            marca: f.sapatoMarca,
            numero: f.sapatoNumero,
            venda: venda("sapato"),
          },
        ]
      : []),
    ...(f.meia
      ? [
          {
            tipo: "meia",
            cor: f.meiaCor,
            descricao: f.meiaDescricao,
            venda: venda("meia"),
          },
        ]
      : []),
    // Colete travels with the accessories but the API returns it under itens.
    ...(f.colete
      ? [
          {
            tipo: "colete",
            cor: f.coleteCor,
            descricao: f.coleteDescricao,
            venda: venda("colete"),
          },
        ]
      : []),
  ];
}

export function buildServiceOrderPayload(
  formData,
  { sinalForms = [], itensVendidos = [], draft = false } = {}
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
      ...(draft ? { employee_id: f.employeeId || undefined } : {}),
      is_partnership: f.isPartnership || false,
      partnership_type: f.partnershipType || "",
      itens: buildItens(f, itensVendidos),
      acessorios: buildAcessorios(f, itensVendidos),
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
      enderecos: [
        {
          cep: f.cep,
          rua: f.rua,
          numero: f.numero,
          bairro: f.bairro,
          complemento: f.complemento,
          cidade: f.cidade,
        },
      ],
    },
  };
}
