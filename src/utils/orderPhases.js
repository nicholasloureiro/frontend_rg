// One vocabulary for OS phases outside the OS list (events, client history,
// link dialog). The list keeps its own map while it is being refactored.
const LABELS = {
  PENDENTE: "Pendente",
  EM_PRODUCAO: "Em produção",
  AGUARDANDO_RETIRADA: "Aguardando retirada",
  AGUARDANDO_DEVOLUCAO: "Aguardando devolução",
  ATRASADO: "Atrasado",
  RECUSADA: "Recusada",
  FINALIZADO: "Finalizado",
  CANCELADA: "Cancelada",
  VIRTUAL: "Lançamento avulso",
};

const keyOf = (phase) =>
  String(phase ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, "_");

export function phaseLabel(phase) {
  const key = keyOf(phase);
  if (!key) return "Sem fase";
  if (LABELS[key]) return LABELS[key];
  const words = key.toLowerCase().replace(/_/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function phaseClassName(phase) {
  const key = keyOf(phase);
  const slug = LABELS[key] ? key.toLowerCase().replace(/_/g, "-") : "desconhecida";
  return `phase-chip phase-${slug}`;
}
