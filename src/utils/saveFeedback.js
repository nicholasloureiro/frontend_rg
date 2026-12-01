import { ITEM_LABELS, isSuitType } from "./osItems";
import { escapeHtml } from "./swal";

// Column sizes of the backend item tables (service_control/order_items.py
// ITEM_TEXT_LIMITS / ACCESSORY_TEXT_LIMITS). The inputs carry them as
// maxLength so a paste cannot produce a value the server will not store.
export const ITEM_TEXT_LIMITS = {
  tipo: 20,
  numero: 50,
  cor: 50,
  manga: 50,
  marca: 100,
  ajuste: 255,
  extras: 1000,
  cintura: 50,
  perna: 50,
  ajuste_cintura: 255,
  ajuste_comprimento: 255,
};
export const ACCESSORY_TEXT_LIMITS = {
  tipo: 20,
  cor: 50,
  numero: 50,
  descricao: 1000,
  marca: 100,
};

const hasText = (v) => typeof v === "string" && v.trim() !== "";

// The draft endpoint never fails on business rules: what it could not store
// comes back as warnings next to success: true. Reading only `success` told
// staff "Rascunho salvo!" while a whole piece or a CPF change was dropped.
export function saveWarnings(response) {
  const list = response?.warnings;
  if (!Array.isArray(list)) return [];
  return list.filter((w) => w && hasText(w.code) && hasText(w.message));
}

export function saveWarningsAlert(warnings) {
  const items = warnings.map((w) => `<li>${escapeHtml(w.message)}</li>`).join("");
  return {
    icon: "warning",
    title: "Salvo, mas parte não foi gravada",
    html: `<ul style="text-align:left;margin:0;padding-left:1.2em">${items}</ul>`,
  };
}

const FIELD_LABELS = {
  tipo: "Tipo",
  numero: "Número",
  cor: "Cor",
  manga: "Manga",
  marca: "Marca",
  ajuste: "Ajuste",
  extras: "Extras",
  cintura: "Cós",
  perna: "Comprimento",
  ajuste_cintura: "Ajuste do cós",
  ajuste_comprimento: "Ajuste do comprimento",
  descricao: "Descrição",
  conjunto: "Conjunto",
  email: "E-mail",
  nome: "Nome",
  cpf: "CPF",
  total: "Total",
  data_pedido: "Data do pedido",
  data_evento: "Data do evento",
  data_retirada: "Data da retirada",
  data_devolucao: "Data da devolução",
  data_prova: "Data da prova",
};

const pieceLabel = (entry) => {
  const base = ITEM_LABELS[entry?.tipo] || entry?.tipo || "Item";
  return isSuitType(entry?.tipo) ? `${base} ${entry?.conjunto ?? 1}` : base;
};

const messagesOf = (value) =>
  (Array.isArray(value) ? value : [value]).filter((m) => typeof m === "string" && m.trim());

// A strict 400 says only "Dados inválidos" at the top; the field that broke
// it is in `details`, keyed like the payload. `payload` names the piece.
export function validationDetailLines(error, payload = {}) {
  const details = error?.response?.data?.details;
  if (!details || typeof details !== "object") return [];
  const lines = [];
  const walk = (node, key, piece) => {
    if (Array.isArray(node) && node.every((n) => typeof n === "string")) {
      const label = FIELD_LABELS[key] || key;
      messagesOf(node).forEach((m) => lines.push(piece ? `${piece} — ${label}: ${m}` : `${label}: ${m}`));
      return;
    }
    if (Array.isArray(node) && (key === "itens" || key === "acessorios")) {
      const sent = payload?.ordem_servico?.[key] || [];
      node.forEach((child, i) => {
        if (child && typeof child === "object") {
          Object.entries(child).forEach(([k, v]) => walk(v, k, pieceLabel(sent[i])));
        }
      });
      return;
    }
    if (node && typeof node === "object") {
      Object.entries(node).forEach(([k, v]) => walk(v, k, piece));
    }
  };
  walk(details, null, null);
  return lines;
}
