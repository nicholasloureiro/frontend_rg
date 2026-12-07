import { capitalizeText } from "./capitalizeText";
import { formatDateBR } from "./dateTime";
import { joinFilled } from "./osItems";
import { mascaraCPF, formatarTelefoneParaExibicao } from "./Mascaras";
import { accessoryPreviewLines, filledDetails, previewAddress, suitPreviewCards } from "./osPreview";

// What the one-page contract (components/os/OsContractSheet) prints, from the
// same props the OS preview takes, so the PDF, the list's print and the
// contract page all read the order the same way.

const DASH = "—";
const orDash = (value) => (value === null || value === undefined || String(value).trim() === "" ? DASH : value);

// One line per piece keeps the table short; "Ajuste: Não" is the default and
// only costs a line on a sheet that has none to spare.
export function sheetItemRows(items, { modalidade, brandName }) {
  const list = Array.isArray(items) ? items : [];
  const suits = suitPreviewCards(list, { modalidade, brandName }).map((card) => ({
    key: card.uid,
    title: card.title,
    sold: card.sold,
    text: filledDetails(card.details)
      .filter((d) => !(d.label === "Ajuste" && d.value === "Não"))
      .map((d) => `${d.label} ${d.value}`)
      .join(" · "),
  }));
  const showSold = modalidade === "Aluguel + Venda";
  const accessories = accessoryPreviewLines(list, { modalidade, brandName }).map((line) => ({
    key: line.key,
    title: line.label,
    sold: showSold && line.sold,
    text: line.value || "",
  }));
  return [...suits, ...accessories];
}

// Dates without a value keep their line with a dash: the attendant fills a
// missing fitting date by hand on the paper.
export function sheetFacts(form = {}) {
  const address = previewAddress(form);
  const event = joinFilled([capitalizeText(form.eventName || ""), form.dataEvento ? formatDateBR(form.dataEvento) : ""], " · ");
  return [
    { label: "Cliente", value: orDash(capitalizeText(form.nome || "")), wide: true },
    { label: "CPF", value: form.isInfant ? "Criança" : orDash(form.cpf ? mascaraCPF(form.cpf) : "") },
    { label: "Telefone", value: orDash(formatarTelefoneParaExibicao(form.telefone || "")) },
    ...(address !== DASH ? [{ label: "Endereço", value: address, wide: true }] : []),
    { label: "Evento", value: orDash(event), wide: true },
    { label: "Prova", value: formatDateBR(form.dataProva) },
    { label: "Retirada", value: formatDateBR(form.dataRetirada) },
    { label: "Devolução", value: formatDateBR(form.dataDevolucao) },
    { label: "Modalidade", value: orDash(form.tipoPagamento) },
  ];
}
