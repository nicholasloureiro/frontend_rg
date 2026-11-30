import { capitalizeText } from "./capitalizeText";
import { toNumber } from "./money";
import { paymentMethodLabel } from "./paymentMethods";
import {
  ITEM_LABELS,
  SUIT_TYPES,
  accessoriesInCatalogueOrder,
  isItemSent,
  isSoldIn,
  itemLabel,
  suitPiecesBySuit,
  joinFilled,
} from "./osItems";

// What the live preview (and so the printed OS) shows for the item list. The
// lines are the ones the three fixed cards printed; only the list of cards
// now follows the OS instead of always showing one of each.

// "Paletó" when the OS has one, "Paletó 2" when it has several.
export function previewItemTitle(item, items) {
  const several = items.filter((i) => i.tipo === item.tipo).length > 1;
  return several ? itemLabel(item, items) : ITEM_LABELS[item.tipo];
}

function suitDetails(item, brandName) {
  const numero = { label: "Nº", value: item.numero };
  const cor = { label: "Cor", value: capitalizeText(item.cor) };
  const marca = { label: "Marca", value: brandName(item.marca) };
  const extras = { label: "Extras", value: item.extras };
  if (item.tipo === "calca") {
    return [
      numero,
      cor,
      { label: "Cós", value: item.cintura },
      { label: "Comprimento", value: item.perna },
      marca,
      ...(item.ajusteCinturaAtivo ? [{ label: "Ajuste Cós", value: `${item.ajusteCintura} cm` }] : []),
      ...(item.ajusteComprimentoAtivo
        ? [{ label: "Ajuste Comprimento", value: `${item.ajusteComprimento} cm` }]
        : []),
      extras,
    ];
  }
  const manga = { label: "Manga", value: item.manga };
  if (item.tipo === "paleto") {
    return [
      numero,
      cor,
      manga,
      marca,
      { label: "Ajuste", value: item.ajusteAtivo ? item.ajuste : "Não" },
      extras,
    ];
  }
  return [numero, cor, manga, marca, extras];
}

export function suitPreviewCards(items, { modalidade, brandName }) {
  return suitPiecesBySuit(items)
    .filter((item) => isItemSent(item, modalidade))
    .map((item) => ({
      uid: item.uid,
      title: previewItemTitle(item, items),
      sold: modalidade === "Aluguel + Venda" && isSoldIn(modalidade, item),
      details: suitDetails(item, brandName),
    }));
}

const withBrand = (text, marca, brandName) => (marca ? `${text} (${brandName(marca)})` : text);

export function accessoryPreviewLines(items, { modalidade, brandName }) {
  return accessoriesInCatalogueOrder(items).flatMap((item) => {
    const sold = isSoldIn(modalidade, item);
    const cor = capitalizeText(item.cor);
    const line = (value) => ({ key: item.tipo, label: ITEM_LABELS[item.tipo], value, sold });
    switch (item.tipo) {
      case "cinto":
        return [
          line(
            withBrand(
              joinFilled([cor, item.numero && `${item.numero}cm`, item.descricao]),
              item.marca,
              brandName
            )
          ),
        ];
      case "sapato":
        return [
          line(
            withBrand(
              joinFilled([cor, item.numero && `Número ${item.numero}`, item.descricao]),
              item.marca,
              brandName
            )
          ),
        ];
      case "passante":
        return [
          line(joinFilled([cor, item.descricao])),
          ...(item.extensor ? [{ key: "extensor", label: "Extensor", value: "Sim", sold }] : []),
        ];
      default:
        return [line(joinFilled([cor, item.descricao]))];
    }
  });
}

// Options of the "Itens Vendidos" select: every item by its card name.
export function soldItemOptions(items) {
  const suits = SUIT_TYPES.flatMap((tipo) => items.filter((i) => i.tipo === tipo));
  return [...suits, ...accessoriesInCatalogueOrder(items)].map((item) => ({
    value: item.uid,
    label: itemLabel(item, items),
  }));
}


const isFilled = (v) => v !== null && v !== undefined && String(v).trim() !== "";

// The printed list is compact: a label with nothing after it is noise on paper.
export const filledDetails = (details) => details.filter((d) => isFilled(d.value));

// The Cliente step no longer requires the address, so the contract must read
// well with any part missing instead of printing "Rua X, 100 -  - Centro".
export function previewAddress(form = {}) {
  const cap = (v) => capitalizeText(v || "");
  const street = joinFilled([cap(form.rua), form.numero], ", ");
  const place = joinFilled([cap(form.bairro), cap(form.cidade)], ", ");
  return joinFilled([street, cap(form.complemento), place]) || "—";
}

const PAYMENT_KIND_LABELS = {
  sinal: "Sinal",
  restante: "Restante",
  parcial: "Pagamento",
  estorno: "Estorno",
  indenizacao: "Indenização",
  multa: "Multa",
};

const paymentKind = (tipo) => {
  const key = String(tipo || "").toLowerCase();
  return PAYMENT_KIND_LABELS[key] || capitalizeText(key.replace(/_/g, " ")) || "Pagamento";
};

const toRow = (key, tipo, entry) => ({
  key,
  kind: paymentKind(tipo),
  method: paymentMethodLabel(entry.forma_pagamento, entry.parcelas),
  amount: toNumber(entry.amount),
});

// Payment lines of the printed OS. While the OS is being edited the sinal is
// whatever the attendant has typed (sinalForms); payments recorded later
// (restante at pickup, estornos) only exist in payment_details. A read-only OS
// prints what was recorded, falling back to the form for orders saved before
// payment_details existed.
export function previewPaymentRows({ sinalForms = [], paymentDetails, readOnly = false } = {}) {
  const details = Array.isArray(paymentDetails) ? paymentDetails : [];
  const recorded = details.map((entry, i) => toRow(`pd-${entry.id ?? i}-${i}`, entry.tipo, entry));
  const fromForm = (sinalForms || []).map((entry, i) => toRow(`sinal-${i}`, "sinal", entry));

  const rows =
    readOnly && recorded.length > 0
      ? recorded
      : [
          ...fromForm,
          ...recorded.filter((_, i) => String(details[i].tipo || "").toLowerCase() !== "sinal"),
        ];
  return rows.filter((row) => row.amount !== 0);
}
