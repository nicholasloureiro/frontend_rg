// The backend only returns AGENDADO / POSSUI PENDÊNCIAS / FINALIZADO now, but
// old rows and caches still carry CANCELADO and SEM DATA; every value needs a
// badge, otherwise the list showed an unstyled chip with the raw enum.
const STATUSES = {
  AGENDADO: { label: "Agendado", className: "event-status-agendado" },
  "POSSUI PENDENCIAS": { label: "Possui pendências", className: "event-status-pendencias" },
  FINALIZADO: { label: "Finalizado", className: "event-status-finalizado" },
  CANCELADO: { label: "Cancelado", className: "event-status-cancelado" },
  "SEM DATA": { label: "Sem data", className: "event-status-sem-data" },
};

const normalize = (value) =>
  String(value)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, " ");

export function eventStatusInfo(status) {
  if (status === null || status === undefined || String(status).trim() === "") {
    return { label: "Sem status", className: "event-status-desconhecido" };
  }
  const hit = STATUSES[normalize(status)];
  if (hit) return { ...hit };
  return { label: String(status).trim(), className: "event-status-desconhecido" };
}
