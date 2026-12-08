export const REASON_KINDS = [
  { value: "RECUSA", label: "Não fechou", hint: "Escolhido quando o cliente não fecha o atendimento." },
  { value: "CANCELAMENTO", label: "Cancelamento pós-venda", hint: "Escolhido ao cancelar uma OS já vendida." },
  { value: "RECLAMACAO", label: "Erros e reclamações", hint: "Categoria escolhida ao registrar um erro ou reclamação." },
];

export function normalizeReasons(data) {
  const rows = Array.isArray(data)
    ? data
    : Array.isArray(data?.results)
      ? data.results
      : Array.isArray(data?.reasons)
        ? data.reasons
        : [];
  return rows.map((row, i) => ({
    ...row,
    is_active: row.is_active !== false,
    sort_order: Number.isFinite(Number(row.sort_order)) && row.sort_order !== null ? Number(row.sort_order) : i,
  }));
}

export function sortReasons(list) {
  return [...list].sort(
    (a, b) =>
      Number(b.is_active) - Number(a.is_active) ||
      a.sort_order - b.sort_order ||
      String(a.name).localeCompare(String(b.name), "pt-BR")
  );
}

// Renumbers 0..n-1 on every move: old data can have gaps or ties in
// sort_order, and a swap of two equal values would change nothing.
export function moveReason(list, id, direction) {
  const ordered = sortReasons(list);
  const from = ordered.findIndex((x) => x.id === id);
  const to = from + direction;
  if (from === -1 || to < 0 || to >= ordered.length) return { list: ordered, changed: [] };
  const next = [...ordered];
  [next[from], next[to]] = [next[to], next[from]];
  const changed = [];
  const out = next.map((item, i) => {
    if (item.sort_order !== i) changed.push({ id: item.id, sort_order: i });
    return { ...item, sort_order: i };
  });
  return { list: out, changed };
}

const fold = (s) =>
  String(s || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .toLowerCase();

export function validateReasonName(name, list, selfId = null) {
  const value = String(name || "").trim();
  if (!value) return "Digite o nome do motivo.";
  if (value.length > 100) return "Use no máximo 100 caracteres.";
  if (list.some((x) => x.id !== selfId && fold(x.name) === fold(value))) return "Esse motivo já existe nesta lista.";
  return null;
}
