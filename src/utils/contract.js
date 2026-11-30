// Contract templates are immutable on the backend: saving creates a new
// version. These helpers keep the editor's draft separate from the version
// on screen and validate it the way the API does (non-empty clauses, each
// titulo/texto non-empty) so the admin sees the problem next to the field.

const isText = (v) => typeof v === "string";
const blank = (v) => !String(v ?? "").trim();

export function normalizeContract(raw) {
  if (!raw || typeof raw !== "object" || !Array.isArray(raw.clauses)) return null;
  return {
    id: raw.id ?? null,
    version: raw.version ?? null,
    title: isText(raw.title) ? raw.title : "",
    clauses: raw.clauses
      .filter((c) => c && typeof c === "object")
      .map((c) => ({ titulo: isText(c.titulo) ? c.titulo : "", texto: isText(c.texto) ? c.texto : "" })),
    declarations: Array.isArray(raw.declarations) ? raw.declarations.filter(isText) : [],
    dateCreated: raw.date_created ?? null,
    createdBy: raw.created_by?.name ?? (isText(raw.created_by) ? raw.created_by : null),
    isCurrent: raw.is_current === true,
  };
}

export function normalizeContractList(data) {
  const rows = Array.isArray(data) ? data : Array.isArray(data?.results) ? data.results : [];
  // List rows may come without the text (only id/version/date); they stay,
  // and "Ver texto" fetches the version itself.
  return rows
    .filter((r) => r && typeof r === "object" && (r.id != null || r.version != null))
    .map((r) => normalizeContract(Array.isArray(r.clauses) ? r : { ...r, clauses: [] }))
    .sort((a, b) => (Number(b.version) || 0) - (Number(a.version) || 0));
}

export function validateContractDraft(draft) {
  const errors = {};
  if (!draft || typeof draft !== "object") {
    return { valid: false, errors: { form: "Contrato vazio." } };
  }
  if (blank(draft.title)) errors.title = "Dê um título ao contrato.";

  const clauses = Array.isArray(draft.clauses) ? draft.clauses : [];
  if (clauses.length === 0) errors.form = "O contrato precisa de pelo menos uma cláusula.";
  const clauseErrors = [];
  clauses.forEach((c, i) => {
    const e = {};
    if (blank(c?.titulo)) e.titulo = "Dê um título à cláusula.";
    if (blank(c?.texto)) e.texto = "Escreva o texto da cláusula.";
    if (Object.keys(e).length) clauseErrors[i] = e;
  });
  if (clauseErrors.length) errors.clauses = clauseErrors;

  const declarations = Array.isArray(draft.declarations) ? draft.declarations : [];
  const declErrors = [];
  declarations.forEach((d, i) => {
    if (blank(d)) declErrors[i] = "Escreva a declaração ou remova a linha.";
  });
  if (declErrors.length) errors.declarations = declErrors;

  return { valid: Object.keys(errors).length === 0, errors };
}

export function moveItem(list, index, direction) {
  const to = index + direction;
  if (index < 0 || index >= list.length || to < 0 || to >= list.length) return list;
  const next = [...list];
  [next[index], next[to]] = [next[to], next[index]];
  return next;
}

export const draftFromContract = (contract) => ({
  title: contract?.title ?? "",
  clauses: (contract?.clauses ?? []).map((c) => ({ ...c })),
  declarations: [...(contract?.declarations ?? [])],
});

// Line breaks inside texto are content (clause 3's items I and II, clause 4's
// a/b/Parágrafo único), so only the outer whitespace is trimmed.
export const buildContractPayload = (draft) => ({
  title: String(draft.title).trim(),
  clauses: draft.clauses.map((c) => ({ titulo: String(c.titulo).trim(), texto: String(c.texto).trim() })),
  declarations: draft.declarations.map((d) => String(d).trim()),
});

export const draftChanged = (draft, contract) =>
  JSON.stringify(buildContractPayload(draft)) !== JSON.stringify(buildContractPayload(draftFromContract(contract)));

// The draft is kept in sessionStorage so an in-app navigation the guard can't
// block (browser back inside the SPA) doesn't throw away a long rewrite (K26).
// It is tied to the version it was based on: restoring it over a newer
// version would silently undo someone else's save.
export const serializeStoredDraft = (draft, contract) =>
  JSON.stringify({ baseVersion: contract?.version ?? null, draft });

export function parseStoredDraft(raw, contract) {
  if (!raw) return null;
  let stored;
  try {
    stored = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!stored || stored.baseVersion !== (contract?.version ?? null)) return null;
  const d = stored.draft;
  const shapeOk =
    d &&
    isText(d.title) &&
    Array.isArray(d.clauses) &&
    d.clauses.every((c) => c && isText(c.titulo) && isText(c.texto)) &&
    Array.isArray(d.declarations) &&
    d.declarations.every(isText);
  if (!shapeOk || !draftChanged(d, contract)) return null;
  return { title: d.title, clauses: d.clauses.map((c) => ({ ...c })), declarations: [...d.declarations] };
}
