import { paymentMethodLabel, splitPaymentMethods } from "./paymentMethods";

// Order matters: it is the legend order on screen.
export const PLANILHA_ROW_KINDS = {
  fechada: { label: "Fechada", className: "planilha-row--fechada" },
  nao_fechada: { label: "Não fechada", className: "planilha-row--nao-fechada" },
  pendente: { label: "Pendente", className: "planilha-row--pendente" },
  pagamento_avulso: { label: "Pagamento avulso", className: "planilha-row--avulso" },
  cancelada: { label: "Cancelada", className: "planilha-row--cancelada" },
};

const upper = (v) =>
  String(v ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .toUpperCase();

export function classifyPlanilhaRow(row) {
  if (!row) return "pendente";
  // A payment with no OS of its own (virtual, or a later payment of an OS
  // opened in another period) is not a "fechamento" either way.
  if (row.is_payment_only === true || upper(row.fase) === "VIRTUAL") return "pagamento_avulso";
  // A cancelled sale still reads SIM (it was closed), but staff must see it is gone.
  if (row.cancelada === true || upper(row.fase) === "CANCELADA") return "cancelada";
  const fech = upper(row.fechamento);
  if (fech === "SIM") return "fechada";
  if (fech === "NAO") return "nao_fechada";
  return "pendente";
}

export function planilhaFormaLabel(row) {
  const methods = splitPaymentMethods(row?.forma_pgto);
  if (methods.length === 0) return "—";
  return methods.map((m) => paymentMethodLabel(m, methods.length === 1 ? row?.parcelas : null)).join(" + ");
}

export function planilhaRecordsCaption(rowCount, totals) {
  const n = Number(rowCount) || 0;
  const base = `${n} ${n === 1 ? "linha" : "linhas"}`;
  const avulsos = Number(totals?.total_lancamentos_avulsos);
  const os = Number(totals?.total_os);
  if (!Number.isFinite(avulsos) || avulsos <= 0 || !Number.isFinite(os)) return base;
  return `${base} (${os} OS + ${avulsos} ${avulsos === 1 ? "lançamento avulso" : "lançamentos avulsos"})`;
}
