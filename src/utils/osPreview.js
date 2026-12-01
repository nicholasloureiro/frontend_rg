import { capitalizeText } from "./capitalizeText";
import { toNumber } from "./money";
import { normalizePaymentMethod, paymentMethodLabel, splitPaymentMethods } from "./paymentMethods";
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

// brandName returns "" while brands load or for a deactivated brand; an empty
// "()" on paper reads like a missing value.
const withBrand = (text, marca, brandName) => {
  const brand = marca ? brandName(marca) : "";
  return brand ? `${text} (${brand})` : text;
};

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

const isEstorno = (tipo) => String(tipo || "").toLowerCase() === "estorno";
const isSinal = (tipo) => String(tipo || "").toLowerCase() === "sinal";

const toRow = (key, tipo, entry) => {
  const amount = toNumber(entry.amount);
  return {
    key,
    kind: paymentKind(tipo),
    method: paymentMethodLabel(entry.forma_pagamento, entry.parcelas),
    // A refund leaves the till: printing it positive reads like money received.
    amount: isEstorno(tipo) ? -Math.abs(amount) : amount,
  };
};

// The checks below mirror backend payments.reconcile_form_sinal so the paper
// shows what the save will store. orderToForm turns the detail's
// pagamento.sinal (= advance_payment, the net of the WHOLE ledger) and the
// joined forma_pagamento into one summary sinal row; adding the ledger's
// restante/parcial to that row would count them twice.
const PLACEHOLDER_METHOD = "nao informado";
const knownMethods = (methods) => methods.filter((m) => m && m !== PLACEHOLDER_METHOD);
const sameSet = (a, b) => a.size === b.size && [...a].every((x) => b.has(x));
const isVoucherEntry = (entry) =>
  Boolean(entry.voucher_id) || normalizePaymentMethod(entry.forma_pagamento) === "voucher";

const validFormRows = (sinalForms) =>
  (sinalForms || []).filter(
    (row) => toNumber(row.amount) > 0 && normalizePaymentMethod(row.forma_pagamento)
  );

const netLedger = (details) =>
  details.reduce(
    (sum, entry) =>
      sum + (isEstorno(entry.tipo) ? -Math.abs(toNumber(entry.amount)) : toNumber(entry.amount)),
    0
  );

const sameMoney = (a, b) => Math.abs(a - b) < 0.005;

function isSummaryEcho(formRows, details) {
  if (formRows.length !== 1 || formRows[0].id) return false;
  const [row] = formRows;
  if (!sameMoney(toNumber(row.amount), netLedger(details))) return false;
  const methods = new Set(knownMethods(splitPaymentMethods(row.forma_pagamento)));
  const ledgerMethods = new Set(
    knownMethods(details.map((entry) => normalizePaymentMethod(entry.forma_pagamento)))
  );
  return methods.size > 0 && sameSet(methods, ledgerMethods);
}

const cashSinalKeys = (entries) =>
  entries
    .filter((entry) => !isVoucherEntry(entry))
    .map((entry) => `${normalizePaymentMethod(entry.forma_pagamento)}|${toNumber(entry.amount).toFixed(2)}`)
    .sort();

// With money outside the sinal (or a row naming several methods) the backend
// cannot tell how much of the row is sinal, so it refuses any change to the
// cash sinal; what is stored then stays what is recorded.
function backendWouldRefuse(formRows, details) {
  const ambiguous =
    formRows.some((row) => splitPaymentMethods(row.forma_pagamento).length > 1) ||
    details.some((entry) => !isSinal(entry.tipo) || isVoucherEntry(entry));
  if (!ambiguous) return false;
  const ledgerSinal = cashSinalKeys(details.filter((entry) => isSinal(entry.tipo)));
  return cashSinalKeys(formRows).join(",") !== ledgerSinal.join(",");
}

// Payment lines of the printed OS. While the OS is being edited the sinal is
// whatever the attendant has typed (sinalForms); payments recorded later
// (restante at pickup, estornos) only exist in payment_details. When the form
// row is just the loaded summary, or a change the backend would refuse, the
// ledger is printed as recorded. A read-only OS prints what was recorded,
// falling back to the form for orders saved before payment_details existed.
export function previewPaymentRows({ sinalForms = [], paymentDetails, readOnly = false } = {}) {
  const details = (Array.isArray(paymentDetails) ? paymentDetails : []).filter(
    (entry) => entry && typeof entry === "object"
  );
  const recorded = details.map((entry, i) => toRow(`pd-${entry.id ?? i}-${i}`, entry.tipo, entry));
  const fromForm = (sinalForms || []).map((entry, i) => toRow(`sinal-${i}`, "sinal", entry));
  const formRows = validFormRows(sinalForms);

  const printRecorded =
    recorded.length > 0 &&
    (readOnly ||
      (formRows.length > 0 &&
        (isSummaryEcho(formRows, details) || backendWouldRefuse(formRows, details))));

  const rows = printRecorded
    ? recorded
    : [...fromForm, ...recorded.filter((_, i) => !isSinal(details[i].tipo))];
  return rows.filter((row) => row.amount !== 0);
}
