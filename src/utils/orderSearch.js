// Order of the list tabs; also the order of the "found in" chips.
export const PHASE_ORDER = [
  "PENDENTE",
  "EM_PRODUCAO",
  "AGUARDANDO_RETIRADA",
  "AGUARDANDO_DEVOLUCAO",
  "ATRASADO",
  "RECUSADA",
  "CANCELADA",
  "FINALIZADO",
];

const LABELS = {
  PENDENTE: "Pendente",
  EM_PRODUCAO: "Em produção",
  AGUARDANDO_RETIRADA: "Aguardando retirada",
  AGUARDANDO_DEVOLUCAO: "Aguardando devolução",
  ATRASADO: "Atrasada",
  RECUSADA: "Recusada",
  CANCELADA: "Cancelada",
  FINALIZADO: "Finalizada",
};

export const phaseLabel = (phase) => LABELS[phase] || phase || "—";

export const normalizeSearchTerm = (q) => String(q ?? "").trim().replace(/^#/, "").trim();

// An OS number is short ("12"), so digits search from the first character;
// names need 3 letters to avoid listing half the clients.
export function shouldSearch(q) {
  const term = normalizeSearchTerm(q);
  if (!term) return false;
  if (/^[\d.\-\s/]+$/.test(term)) return true;
  return term.length >= 3;
}

// ATRASADO is not a stored phase: it is AGUARDANDO_DEVOLUCAO past the return
// date, so a late return opens the Atrasadas tab.
export function tabForResult(result) {
  if (result?.phase === "AGUARDANDO_DEVOLUCAO" && result.is_late) return "ATRASADO";
  return result?.phase;
}

export function groupByTab(results) {
  const counts = new Map();
  for (const r of results) {
    const tab = tabForResult(r);
    counts.set(tab, (counts.get(tab) || 0) + 1);
  }
  const rank = (tab) => (PHASE_ORDER.indexOf(tab) === -1 ? 99 : PHASE_ORDER.indexOf(tab));
  return [...counts.entries()]
    .sort((a, b) => rank(a[0]) - rank(b[0]))
    .map(([tab, count]) => ({ tab, label: phaseLabel(tab), count }));
}
