export const KIND_LABELS = { ERRO: "Erro", RECLAMACAO: "Reclamação" };
export const KIND_OPTIONS = [
  { value: "ERRO", label: "Erro" },
  { value: "RECLAMACAO", label: "Reclamação" },
];

// There is no stored status: a complaint counts as solved once someone wrote
// what was done about it.
export function complaintStatus(complaint) {
  return String(complaint?.solucao || "").trim()
    ? { key: "resolvido", label: "Resolvido", tone: "ok" }
    : { key: "pendente", label: "Pendente", tone: "warn" };
}

const orderDigits = (value) => String(value ?? "").trim().replace(/^#/, "");

// A new record must say which kind of problem it was (the "Erros e reclamações"
// list in Motivos), so the summary can count by category. Records filed before
// the categories existed stay valid when edited without one.
export function validateComplaint(form, today, { requireCategory = false } = {}) {
  const errors = {};
  if (!form.date) errors.date = "Informe a data.";
  else if (today && form.date > today) errors.date = "A data não pode estar no futuro.";
  if (!form.kind) errors.kind = "Escolha se foi erro ou reclamação.";
  if (!form.employeeId) errors.employeeId = "Escolha o vendedor envolvido.";
  if (requireCategory && !form.categoryId) errors.categoryId = "Escolha a categoria.";
  if (!String(form.relato || "").trim()) errors.relato = "Conte o que aconteceu.";
  const os = orderDigits(form.orderId);
  if (os && !/^\d+$/.test(os)) errors.orderId = "Use só o número da OS, por exemplo 1234.";
  return errors;
}

export function buildComplaintPayload(form, originalCategoryId = null) {
  const os = orderDigits(form.orderId);
  const payload = {
    date: form.date,
    kind: form.kind,
    employee_id: Number(form.employeeId),
    relato: String(form.relato || "").trim(),
    solucao: String(form.solucao || "").trim(),
    service_order_id: os ? Number(os) : null,
  };
  // Left out when it was and stays empty (an old record keeps none); an explicit
  // null only when the user picked "Sem categoria" over a saved one, because the
  // API keeps the current category when the field is missing.
  if (form.categoryId) payload.category_id = Number(form.categoryId);
  else if (originalCategoryId != null) payload.category_id = null;
  return payload;
}

export const NO_CATEGORY_LABEL = "Sem categoria";
// What the list endpoint takes as ?category_id= for records without one.
export const CATEGORY_NONE = "none";

export const categoryLabel = (complaint) => complaint?.category?.name || NO_CATEGORY_LABEL;

// Active RECLAMACAO reasons, plus the record's own category if it was deactivated
// since: the select must show what is saved instead of "Selecione".
export function categoryOptions(reasons, current) {
  const options = (reasons || [])
    .filter((r) => r && r.is_active !== false)
    .map((r) => ({ value: String(r.id), label: r.name }));
  if (current?.id != null && !options.some((o) => o.value === String(current.id))) {
    options.push({ value: String(current.id), label: `${current.name} (desativada)` });
  }
  return options;
}

// Summary by_category -> BarList rows. null (not []) when the server has no
// such field yet, so the card says "Indisponível" rather than "nenhum registro".
export function categoryRows(byCategory) {
  if (!Array.isArray(byCategory)) return null;
  return byCategory.map((r) => {
    const name = r?.name || NO_CATEGORY_LABEL;
    return {
      key: r?.category_id == null ? CATEGORY_NONE : String(r.category_id),
      label: name,
      title: name,
      value: r?.count,
    };
  });
}

export function normalizeComplaintList(data) {
  if (Array.isArray(data)) return { rows: data, count: data.length, page: 1, totalPages: 1 };
  const rows = Array.isArray(data?.results) ? data.results : [];
  return {
    rows,
    count: Number.isFinite(Number(data?.count)) ? Number(data.count) : rows.length,
    page: Number(data?.page) || 1,
    totalPages: Number(data?.total_pages) || 1,
  };
}

export const monthStart = (isoDay) => `${String(isoDay).slice(0, 7)}-01`;
