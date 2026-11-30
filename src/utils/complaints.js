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

export function validateComplaint(form, today) {
  const errors = {};
  if (!form.date) errors.date = "Informe a data.";
  else if (today && form.date > today) errors.date = "A data não pode estar no futuro.";
  if (!form.kind) errors.kind = "Escolha se foi erro ou reclamação.";
  if (!form.employeeId) errors.employeeId = "Escolha o vendedor envolvido.";
  if (!String(form.relato || "").trim()) errors.relato = "Conte o que aconteceu.";
  const os = orderDigits(form.orderId);
  if (os && !/^\d+$/.test(os)) errors.orderId = "Use só o número da OS, por exemplo 1234.";
  return errors;
}

export function buildComplaintPayload(form) {
  const os = orderDigits(form.orderId);
  return {
    date: form.date,
    kind: form.kind,
    employee_id: Number(form.employeeId),
    relato: String(form.relato || "").trim(),
    solucao: String(form.solucao || "").trim(),
    service_order_id: os ? Number(os) : null,
  };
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
