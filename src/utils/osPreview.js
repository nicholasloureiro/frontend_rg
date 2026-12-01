import { capitalizeText } from "./capitalizeText";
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

